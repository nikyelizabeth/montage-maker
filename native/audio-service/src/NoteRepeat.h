// Note repeat on the engine clock (1.6.14 Labs `labs.noteRepeat`). While a note on the target instrument track is held, the
// audio thread retriggers it at a musical rate with swing, gate and optional fixed velocity, timed in output samples (the
// same clock the instrument host's mailboxes use). Mirrors src/shared/music/noteRepeat.ts (planNoteRepeatHits): hit 0 sounds at
// the note-on, odd hits are delayed by swing% of the step, each hit lasts gate% of the step (never past the next hit), note-off
// ends the run at once. Patent-safe form: held-note retrigger at musical divisions (pre-2010 sampler convention).
//
// Threads: Cell::publish runs on the serialized control thread only; Cell::read and every Repeater member run on the audio
// thread only (inside SourceHost::dispatch). No allocation, locks, waits, I/O or retries anywhere here: a torn settings read is
// detected by the sequence counter and the previous settings are kept for that span.
#pragma once
#include "MidiQueue.h"
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>

namespace mmrepeat
{
// Wire `rate` strings, index order = NOTE_REPEAT_RATES in noteRepeat.ts. Step length in quarter notes per rate.
constexpr const char* kRates[] = { "1/4", "1/8", "1/8T", "1/16", "1/16T", "1/32" };
constexpr int kRateCount = 6;
constexpr double kRateQuarters[kRateCount] = { 1.0, 0.5, 1.0 / 3.0, 0.25, 1.0 / 6.0, 0.125 };
constexpr int kMaxHeld = 16;          // simultaneously held repeating notes; more are passed through unrepeated (counted)
constexpr double kMinBpm = 1.0, kMaxBpm = 999.0;

// Musical settings as sent by the control plane (`noteRepeatSet`). Ranges match sanitizeNoteRepeat():
// rate 0..5 (kRates index), swing 0..100 %, gate 1..100 %, fixedVelocity 1..127, bpm 1..999, track = wire instrument track (1..2^32-1).
struct Musical
{
    bool enabled = false;
    uint32_t track = 0;
    int rate = 3;
    int swing = 0;
    int gate = 50;
    bool velocityFollow = true;
    int fixedVelocity = 100;
    double bpm = 120.0;
    bool operator== (const Musical& o) const noexcept
    {
        return enabled == o.enabled && track == o.track && rate == o.rate && swing == o.swing && gate == o.gate
            && velocityFollow == o.velocityFollow && fixedVelocity == o.fixedVelocity && bpm == o.bpm;
    }
    bool operator!= (const Musical& o) const noexcept { return ! (*this == o); }
};

inline bool valid (const Musical& m) noexcept
{
    return (! m.enabled || m.track != 0) && m.rate >= 0 && m.rate < kRateCount && m.swing >= 0 && m.swing <= 100 && m.gate >= 1 && m.gate <= 100
        && m.fixedVelocity >= 1 && m.fixedVelocity <= 127 && std::isfinite (m.bpm) && m.bpm >= kMinBpm && m.bpm <= kMaxBpm;
}

// Single-writer sequence-locked snapshot. Writer: control thread. Reader: audio thread, wait-free (one attempt per span).
class Cell
{
    static_assert (std::atomic<uint64_t>::is_always_lock_free, "note repeat settings must be lock-free");
    std::atomic<uint32_t> seq { 0 };
    std::atomic<uint64_t> packed { 0 }; // bits 0 enabled, 1 velocityFollow, 2-4 rate, 5-11 swing, 12-18 gate, 19-25 fixedVelocity, 26-45 bpm x 1000
    std::atomic<uint32_t> track { 0 };
public:
    // Control thread only. Returns false (and publishes nothing) for out-of-range settings.
    bool publish (const Musical& m) noexcept
    {
        if (! valid (m)) return false;
        const uint64_t milli = (uint64_t) std::llround (m.bpm * 1000.0);
        const uint64_t word = (m.enabled ? 1u : 0u) | (m.velocityFollow ? 2u : 0u) | (uint64_t (m.rate) << 2) | (uint64_t (m.swing) << 5)
            | (uint64_t (m.gate) << 12) | (uint64_t (m.fixedVelocity) << 19) | (milli << 26);
        const auto s = seq.load (std::memory_order_relaxed);
        seq.store (s + 1, std::memory_order_relaxed);
        std::atomic_thread_fence (std::memory_order_release);
        packed.store (word, std::memory_order_relaxed);
        track.store (m.track, std::memory_order_relaxed);
        seq.store (s + 2, std::memory_order_release);
        return true;
    }
    // Audio thread. False = a publish was in progress; the caller keeps its previous settings (no retry loop).
    bool read (Musical& out) const noexcept
    {
        const auto s1 = seq.load (std::memory_order_acquire);
        if (s1 & 1u) return false;
        const auto word = packed.load (std::memory_order_relaxed);
        const auto t = track.load (std::memory_order_relaxed);
        std::atomic_thread_fence (std::memory_order_acquire);
        if (seq.load (std::memory_order_relaxed) != s1) return false;
        Musical m;
        m.enabled = (word & 1u) != 0; m.velocityFollow = (word & 2u) != 0;
        m.rate = int ((word >> 2) & 7u); m.swing = int ((word >> 5) & 127u); m.gate = int ((word >> 12) & 127u);
        m.fixedVelocity = int ((word >> 19) & 127u); m.bpm = double ((word >> 26) & 0xFFFFFu) / 1000.0; m.track = t;
        if (s1 == 0) m = Musical {}; // never published: off
        out = m;
        return true;
    }
};

// Audio-thread repeater owned by one SourceHost. Emit is `void (const mmmidi::Event&, int64_t at) noexcept`; `at` is an
// absolute output sample, emitted in non-decreasing order as long as the caller interleaves flush() before each queue event.
class Repeater
{
    struct Held
    {
        bool used = false;
        uint8_t velocity = 0;
        uint32_t index = 0;     // index of the next hit (hit 0 = the note-on itself)
        double nextBase = 0;    // unswung output sample of the next hit
        int64_t nextOn = 0;     // output sample of the next hit
        int64_t offAt = -1;     // output sample of the pending gate end, -1 = no sounding hit
        mmmidi::Event note {};  // the held note-on (track, channel, number, generation)
    };
    std::array<Held, kMaxHeld> held {};
    Musical settings {};
    double sampleRate = 0, step = 0, swing = 0;
    int64_t gate = 1;
    bool active = false;
    uint64_t hitCount = 0, overflowCount = 0;

    template <typename Emit> static void send (const Held& h, mmmidi::Kind kind, uint16_t value, int64_t at, Emit& emit) noexcept
    {
        auto e = h.note; e.kind = kind; e.value = value; e.sample = at;
        emit (e, at);
    }
    int64_t hitTime (const Held& h) const noexcept { return (int64_t) std::llround (h.nextBase + ((h.index & 1u) != 0 ? swing : 0.0)); }
    // After a hit sounded at `at`: schedule the next hit and this hit's gate end (never past the next hit, never before `at` + 1).
    void advance (Held& h, int64_t at) noexcept
    {
        ++h.index; h.nextBase += step;
        h.nextOn = std::max (at + 1, hitTime (h));
        h.offAt = std::min (at + gate, h.nextOn);
    }
    Held* find (const mmmidi::Event& e) noexcept
    {
        for (auto& h : held) if (h.used && h.note.channel == e.channel && h.note.number == e.number) return &h;
        return nullptr;
    }
public:
    bool enabled() const noexcept { return active; }
    uint32_t track() const noexcept { return settings.track; }
    uint64_t hits() const noexcept { return hitCount; }
    uint64_t overflows() const noexcept { return overflowCount; }
    int heldNotes() const noexcept { int n = 0; for (const auto& h : held) n += h.used ? 1 : 0; return n; }

    // Once per span, before any event: picks up new settings. Disabling or retargeting ends every held run at `at` with a
    // note-off; a new rate/swing/gate applies from each held note's next hit.
    template <typename Emit> void begin (const Cell* cell, double rate, int64_t at, Emit&& emit) noexcept
    {
        Musical m = settings;
        if (cell == nullptr) m = Musical {};
        else if (! cell->read (m)) m = settings;
        if (m == settings && rate == sampleRate) return;
        if (! m.enabled || m.track != settings.track) releaseAll (at, emit);
        settings = m; sampleRate = rate;
        step = rate > 0 ? kRateQuarters[m.rate] * 60.0 / m.bpm * rate : 0;
        swing = step * m.swing / 100.0;
        gate = std::max<int64_t> (1, (int64_t) std::floor (step * m.gate / 100.0));
        active = m.enabled && step >= 2.0;
        if (! active) releaseAll (at, emit);
    }
    // A queue event for a hosted instrument track at output sample `at`. True = consumed (the repeater emitted what is needed);
    // false = deliver the event unchanged. Call flush(at) first.
    template <typename Emit> bool intercept (const mmmidi::Event& e, int64_t at, Emit&& emit) noexcept
    {
        if (! active || e.track != settings.track) return false;
        const bool on = e.kind == mmmidi::Kind::NoteOn && e.value > 0;
        const bool off = e.kind == mmmidi::Kind::NoteOff || (e.kind == mmmidi::Kind::NoteOn && e.value == 0);
        if (e.kind == mmmidi::Kind::AllNotesOff) { for (auto& h : held) if (h.used && h.note.channel == e.channel) h = Held {}; return false; }
        if (! on && ! off) return false;
        Held* h = find (e);
        if (off)
        {
            if (h == nullptr) return false;
            if (h->offAt >= 0) send (*h, mmmidi::Kind::NoteOff, 0, at, emit);
            *h = Held {};
            return true;
        }
        if (h != nullptr) { if (h->offAt >= 0) send (*h, mmmidi::Kind::NoteOff, 0, at, emit); }
        else for (auto& slot : held) if (! slot.used) { h = &slot; break; }
        if (h == nullptr) { ++overflowCount; return false; }
        *h = Held {};
        h->used = true; h->note = e; h->note.kind = mmmidi::Kind::NoteOn;
        h->velocity = settings.velocityFollow ? (uint8_t) std::clamp<int> (e.value, 1, 127) : (uint8_t) settings.fixedVelocity;
        h->nextBase = double (at);
        send (*h, mmmidi::Kind::NoteOn, h->velocity, at, emit);
        ++hitCount;
        advance (*h, at);
        return true;
    }
    // Emits every generated gate end / hit before `until`, earliest first (a gate end before a hit at the same sample).
    template <typename Emit> void flush (int64_t until, Emit&& emit) noexcept
    {
        if (! active) return;
        for (int guard = 0; guard < 65536; ++guard)
        {
            Held* next = nullptr; int64_t when = 0; bool isOff = false;
            auto consider = [&] (Held& h, int64_t t, bool off) noexcept {
                if (next == nullptr || t < when || (t == when && off && ! isOff)) { next = &h; when = t; isOff = off; }
            };
            for (auto& h : held)
            {
                if (! h.used) continue;
                if (h.offAt >= 0) consider (h, h.offAt, true);
                consider (h, h.nextOn, false);
            }
            if (next == nullptr || when >= until) return;
            if (isOff) { send (*next, mmmidi::Kind::NoteOff, 0, when, emit); next->offAt = -1; }
            else { send (*next, mmmidi::Kind::NoteOn, next->velocity, when, emit); ++hitCount; advance (*next, when); }
        }
    }
    // Ends every held run at `at` (note-off for sounding hits).
    template <typename Emit> void releaseAll (int64_t at, Emit&& emit) noexcept
    {
        for (auto& h : held)
        {
            if (h.used && h.offAt >= 0) send (h, mmmidi::Kind::NoteOff, 0, at, emit);
            h = Held {};
        }
    }
    // After a panic/rebind the sources are already silent: drop held runs without emitting.
    void clear() noexcept { for (auto& h : held) h = Held {}; }
};
}
