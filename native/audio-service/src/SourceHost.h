// Native instrument host (DAW-D8c). Main.cpp links it (checkpoint 2b) but DORMANT: nothing publishes a host
// until the authenticated instrumentPrepare/Activate path (checkpoint 4); no protocol/UI includes it.
// ONE SourceHost is the single Handoff consumer/global-clock owner for a device span: dispatch()
// runs once per span BEFORE rt.render and fans events out by track to fixed mailboxes.
// Sources never touch the Handoff. Live mode is transport independent (locate/loop/stop splits
// inside RtEngine neither re-dispatch nor kill live notes); the immutable-score PolySynthSource
// is a different mode and is never mixed with this one. Generation checks are detection only.
#pragma once
#include "PolySynthSource.h"
#include "OfflineRender.h"
#include "SamplerSource.h"
#include "PluginHandoff.h"
#include "NoteRepeat.h"
#include "RackRoute.h"
#include <algorithm>
#include <cmath>
#include <map>
#include <chrono>
#include <optional>
#include <thread>

namespace mmsynth
{
constexpr size_t kHostMaxSources = 8;
constexpr uint32_t kMailboxCapacity = 256; // power of two

struct HostShared
{
    std::atomic<bool> silenced { false }; // set by retire() (control) or a refused/stale owner (callback)
    int64_t spanStart = 0, spanEnd = 0;   // audio thread only: the single device span being rendered
    // DAW-E3e: audio thread only. False until the published host dispatched its first span. instrumentPrepare publishes the
    // graph (sources included) before instrumentActivate publishes the host, and a running device renders blocks in between:
    // the sources stay DORMANT (silence, no state change) instead of latching ClockMismatch against the unset span.
    bool spanValid = false;
    std::atomic<uint64_t> routed { 0 }, unknownTrack { 0 }, unsupported { 0 }, lateEvents { 0 }, refusals { 0 }, dispatches { 0 };
    std::atomic<uint64_t> dormantRenders { 0 }; // DAW-E3e (status): renders before the first span
    std::atomic<int> lastFailure { -1 };         // DAW-E3e (status): SourceState of the last source failure, -1 = none
    void noteFailure (SourceState s) noexcept { lastFailure.store ((int) s, std::memory_order_relaxed); }
    bool dormant (float* l, float* r, int n) noexcept
    {
        if (spanValid) return false;
        std::fill_n (l, n, 0.0f);
        if (r != nullptr) std::fill_n (r, n, 0.0f);
        dormantRenders.fetch_add (1, std::memory_order_relaxed);
        return true;
    }
};

// Fixed-size event mailbox shared by live instrument sources (audio thread only: dispatch and render share the callback).
struct MailboxCore
{
    struct Slot { int64_t at = 0; mmmidi::Event event; };
    std::array<Slot, kMailboxCapacity> box {};
    uint32_t head = 0, tail = 0;
    bool full() const noexcept { return tail - head == kMailboxCapacity; }
    bool empty() const noexcept { return head == tail; }
    void clear() noexcept { head = tail = 0; }
    void push (int64_t at, const mmmidi::Event& e) noexcept { box[tail++ & (kMailboxCapacity - 1)] = { at, e }; } // caller checks full()
    bool frontBefore (int64_t limit) const noexcept { return head != tail && box[head & (kMailboxCapacity - 1)].at < limit; }
    Slot pop() noexcept { return box[head++ & (kMailboxCapacity - 1)]; }
};

// Common base of the live instrument sources a SourceHost routes to (synth or sampler). Virtuals run on the audio thread.
class HostedSource : public mmrt::MonoSource
{
public:
    const uint32_t track;
    virtual bool supports (const mmmidi::Event& e) const noexcept = 0; // own predicate: unsupported events are counted, never dropped silently
    virtual bool push (int64_t at, const mmmidi::Event& e) noexcept = 0;
    virtual void panic (SourceState reason) noexcept = 0;
    virtual void rebind (uint64_t generation) noexcept = 0; // authorized funnel cancel: silence and bind the new generation, no latch
protected:
    const std::shared_ptr<HostShared> shared;
    HostedSource (mmrt::Engine& engine, std::shared_ptr<HostShared> s, uint32_t t)
        : MonoSource (engine.monoSourceOwner(), engine.sampleRate()), track (t), shared (std::move (s)) {}
};

class LiveSynthSource final : public HostedSource
{
    friend class SourceHost;
    using Slot = MailboxCore::Slot;
    PolySynth synth;
    std::array<float, mmrt::kMaxBlock> right {};
    MailboxCore mailbox;
    int64_t nextOutput = 0;
    bool observed = false;
    SourceState state = SourceState::Ready;

    LiveSynthSource (mmrt::Engine& engine, std::shared_ptr<HostShared> s, uint32_t t) : HostedSource (engine, std::move (s), t) {}
    bool fail (SourceState reason, float* output, int n) noexcept
    {
        state = reason; shared->noteFailure (reason); synth.cancel(); mailbox.clear(); std::fill_n (output, n, 0.0f); return false;
    }
public:
    bool supports (const mmmidi::Event& e) const noexcept override { return PolySynthSource::supported (e); }
    bool push (int64_t at, const mmmidi::Event& e) noexcept override
    {
        if (state != SourceState::Ready && state != SourceState::Playing) return false;
        if (mailbox.full()) { state = SourceState::MailboxOverflow; synth.cancel(); mailbox.clear(); return false; }
        mailbox.push (at, e);
        return true;
    }
    void panic (SourceState reason) noexcept override { if (state == SourceState::Ready || state == SourceState::Playing) state = reason; synth.cancel(); mailbox.clear(); }
    // Authorized funnel cancel: silence, clear mailbox and bind the new generation without latching.
    void rebind (uint64_t generation) noexcept override
    {
        mailbox.clear();
        if ((state == SourceState::Ready || state == SourceState::Playing) && ! synth.rebind (generation)) state = SourceState::DspRefused;
    }
    SourceState sourceState() const noexcept { return state; }
    size_t activeVoices() const noexcept { return synth.activeVoices(); }
    bool renderMono (float* output, int n, const mmrt::MonoSourceContext& context) noexcept override
    {
        if (! output || n <= 0 || n > mmrt::kMaxBlock) return false;
        if (state != SourceState::Ready && state != SourceState::Playing) { std::fill_n (output, n, 0.0f); return false; }
        if (shared->silenced.load (std::memory_order_acquire)) return fail (SourceState::HostMuted, output, n);
        if (context.sampleRate != preparedSampleRate) return fail (SourceState::RateChanged, output, n);
        if (shared->dormant (output, nullptr, n)) return true; // DAW-E3e: graph published, host not dispatching yet
        // Render must lie inside the span dispatch() consumed: Handoff clock and engine output clock are locked.
        if (context.outputSample < shared->spanStart || context.outputSample > shared->spanEnd - n
            || (observed && context.outputSample != nextOutput)) return fail (SourceState::ClockMismatch, output, n);
        observed = true; nextOutput = context.outputSample + n; state = SourceState::Playing;
        int done = 0;
        while (mailbox.frontBefore (context.outputSample + n))
        {
            const auto slot = mailbox.pop();
            int offset = 0;
            if (slot.at < context.outputSample) shared->lateEvents.fetch_add (1, std::memory_order_relaxed); // apply-and-count
            else offset = int (slot.at - context.outputSample);
            if (offset > done && ! synth.renderSamples (output + done, right.data() + done, offset - done)) return fail (SourceState::DspRefused, output, n);
            done = std::max (done, offset);
            if (! synth.apply (slot.event)) return fail (SourceState::DspRefused, output, n);
        }
        if (done < n && ! synth.renderSamples (output + done, right.data() + done, n - done)) return fail (SourceState::DspRefused, output, n);
        if (shared->silenced.load (std::memory_order_acquire)) return fail (SourceState::HostMuted, output, n);
        return true;
    }
};

// DAW-D10 cp4c commit B: one zone of a live sampler (control-side description). `buf` / `stream` is pinned by the source.
struct SamplerZoneSpec
{
    int lowNote = 0, highNote = 127, lowVel = 1, highVel = 127, rrIndex = 0;
    std::shared_ptr<mmrt::ClipBuf> buf;
    // R12b disk streaming: set instead of `buf` for a sample streamed through the BlockPool (exactly one of the two). The
    // sample must stay registered in its pool until the source is gone (control thread removes it after retiring the host).
    std::shared_ptr<mmstream::StreamedSample> stream;
    mmsampler::Params params; // rootNote, tuneCents, sampleRate (NaN = engine rate), startOffset, gain, ADSR
};
constexpr size_t kSamplerMaxZones = 1024; // must equal MAX_SAMPLER_ZONES in src/shared/audioProtocol.ts

// Live multisampler on the same MailboxCore as LiveSynthSource. The zone table is immutable after build (control side, before
// activate()); the audio thread only reads it and touches raw const ClipBuf* (the owning shared_ptrs live in `owners` and
// die with the source on the control thread, so the last reference never drops in the callback).
class LiveSamplerSource final : public HostedSource
{
    friend class SourceHost;
    struct Zone { const mmrt::ClipBuf* buf; mmstream::StreamedSample* stream; mmsampler::Params params; };
    struct Group { uint32_t first, count; };
    static constexpr uint16_t kNone = 0xFFFF;
    const std::vector<std::shared_ptr<mmrt::ClipBuf>> owners; // control thread only
    std::vector<std::shared_ptr<mmstream::StreamedSample>> streamOwners; // control thread only; set once in build()
    const std::vector<Zone> zones;
    const std::vector<uint16_t> order;     // zone indices, grouped in round-robin order
    const std::vector<Group> groups;       // distinct matching sets
    const std::vector<uint16_t> cellGroup; // [note * 128 + velocity] -> group or kNone
    const int voices;
    std::vector<uint32_t> rrCounter;       // sized at build, never resized
    std::array<mmsampler::Voice, mmsampler::kMaxVoices> pool {}, ghosts {};
    std::array<int, 128> heldSlot {};
    std::array<int64_t, 128> heldAge {};
    std::array<bool, 128> pending {};
    bool sustain = false;
    std::atomic<uint32_t> underruns { 0 };
    MailboxCore mailbox;
    int64_t nextOutput = 0, ageCounter = 0;
    bool observed = false;
    SourceState state = SourceState::Ready;

    LiveSamplerSource (mmrt::Engine& engine, std::shared_ptr<HostShared> s, uint32_t t, std::vector<std::shared_ptr<mmrt::ClipBuf>> o, std::vector<Zone> z,
                       std::vector<uint16_t> ord, std::vector<Group> g, std::vector<uint16_t> cells, int v)
        : HostedSource (engine, std::move (s), t), owners (std::move (o)), zones (std::move (z)), order (std::move (ord)), groups (std::move (g)),
          cellGroup (std::move (cells)), voices (v), rrCounter (groups.size(), 0)
    {
        resetState();
    }
    void resetState() noexcept
    {
        for (auto& v : pool) v.kill();
        for (auto& v : ghosts) v.kill();
        heldSlot.fill (-1); heldAge.fill (0); pending.fill (false);
        std::fill (rrCounter.begin(), rrCounter.end(), 0u);
        sustain = false; ageCounter = 0;
    }
    bool fail (SourceState reason, float* output, int n) noexcept
    {
        state = reason; shared->noteFailure (reason); resetState(); mailbox.clear(); std::fill_n (output, n, 0.0f); return false;
    }
    static bool matches (const SamplerZoneSpec& z, int note, int vel) noexcept
    {
        return z.lowNote <= note && note <= z.highNote && z.lowVel <= vel && vel <= z.highVel;
    }
    // Control thread. Returns null + error on invalid input.
    static std::shared_ptr<LiveSamplerSource> build (mmrt::Engine& engine, std::shared_ptr<HostShared> shared, uint32_t track,
                                                     const std::vector<SamplerZoneSpec>& specs, int voices, std::string& error)
    {
        if (specs.empty() || specs.size() > kSamplerMaxZones) { error = "sampler zone count out of range"; return {}; }
        if (voices < 1 || voices > mmsampler::kMaxVoices) { error = "voice count out of range"; return {}; }
        const double rate = engine.sampleRate();
        if (! (rate >= 8000 && rate <= 384000)) { error = "invalid sample rate"; return {}; }
        std::vector<std::shared_ptr<mmrt::ClipBuf>> owners;
        std::vector<std::shared_ptr<mmstream::StreamedSample>> streams;
        std::vector<Zone> zs;
        for (const auto& sp : specs)
        {
            const bool hasBuf = sp.buf && sp.buf->length.load() >= 1, hasStream = sp.stream && sp.stream->length() >= 1;
            if (hasBuf == hasStream) { error = "sampler zone has no sample"; return {}; }
            if (sp.lowNote < 0 || sp.highNote > 127 || sp.lowNote > sp.highNote || sp.lowVel < 1 || sp.highVel > 127 || sp.lowVel > sp.highVel
                || sp.rrIndex < 0 || sp.rrIndex > 1023) { error = "sampler zone range invalid"; return {}; }
            mmsampler::Params p = sp.params;
            p.outputRate = rate;
            if (std::isnan (p.sampleRate)) p.sampleRate = rate;
            zs.push_back ({ hasBuf ? sp.buf.get() : nullptr, hasStream ? sp.stream.get() : nullptr, mmsampler::normalize (p) });
            if (hasBuf) owners.push_back (sp.buf);
            else streams.push_back (sp.stream);
        }
        std::vector<uint16_t> order, cells (128 * 128, kNone);
        std::vector<Group> groups;
        std::map<std::vector<uint16_t>, uint16_t> seen;
        for (int note = 0; note < 128; ++note)
            for (int vel = 1; vel < 128; ++vel)
            {
                std::vector<uint16_t> m;
                for (size_t k = 0; k < specs.size(); ++k) if (matches (specs[k], note, vel)) m.push_back ((uint16_t) k);
                if (m.empty()) continue;
                std::stable_sort (m.begin(), m.end(), [&] (uint16_t a, uint16_t b) { return specs[a].rrIndex < specs[b].rrIndex; });
                auto it = seen.find (m);
                if (it == seen.end())
                {
                    it = seen.emplace (m, (uint16_t) groups.size()).first;
                    groups.push_back ({ (uint32_t) order.size(), (uint32_t) m.size() });
                    order.insert (order.end(), m.begin(), m.end());
                }
                cells[(size_t) (note * 128 + vel)] = it->second;
            }
        auto src = std::shared_ptr<LiveSamplerSource> (new LiveSamplerSource (engine, std::move (shared), track, std::move (owners), std::move (zs),
                                                                             std::move (order), std::move (groups), std::move (cells), voices));
        src->streamOwners = std::move (streams);
        return src;
    }
    bool streams() const noexcept { return ! streamOwners.empty(); }
    static double velocityGain (int v) noexcept { return v >= 127 ? 1.0 : (double) v / 127.0 * ((double) v / 127.0); }
    bool heldValid (int note) const noexcept
    {
        const int s = heldSlot[(size_t) note];
        return s >= 0 && pool[(size_t) s].isActive() && pool[(size_t) s].age == heldAge[(size_t) note];
    }
    void releaseNote (int note) noexcept
    {
        if (heldValid (note)) pool[(size_t) heldSlot[(size_t) note]].noteOff (0);
        heldSlot[(size_t) note] = -1; pending[(size_t) note] = false;
    }
    void releaseAll() noexcept { for (int n = 0; n < 128; ++n) releaseNote (n); }
    void releasePending() noexcept { for (int n = 0; n < 128; ++n) if (pending[(size_t) n]) releaseNote (n); }
    void noteOn (int note, int vel) noexcept
    {
        const uint16_t g = cellGroup[(size_t) (note * 128 + vel)];
        if (g == kNone) return;
        releaseNote (note); // retrigger of a held key releases the old voice instead of hanging it
        const Group& gr = groups[g];
        const Zone& z = zones[order[gr.first + rrCounter[g]++ % gr.count]];
        int slot = -1;
        for (int k = 0; k < voices && slot < 0; ++k) if (! pool[(size_t) k].isActive()) slot = k;
        if (slot < 0)
        {   // steal oldest released, else oldest; the displaced voice fades out in a ghost slot (no click)
            int pick = -1;
            for (int k = 0; k < voices; ++k)
            {
                const auto& v = pool[(size_t) k];
                if (pick < 0 || (v.isReleased() && ! pool[(size_t) pick].isReleased()) || (v.isReleased() == pool[(size_t) pick].isReleased() && v.age < pool[(size_t) pick].age)) pick = k;
            }
            int gh = -1;
            for (int k = 0; k < mmsampler::kMaxVoices && gh < 0; ++k) if (! ghosts[(size_t) k].isActive()) gh = k;
            if (gh < 0) gh = 0;
            ghosts[(size_t) gh] = pool[(size_t) pick];
            ghosts[(size_t) gh].steal (0, mmsampler::kStealFadeFrames);
            slot = pick;
        }
        mmsampler::Params p = z.params;
        p.note = note; p.gain = z.params.gain * velocityGain (vel);
        if (z.stream != nullptr) pool[(size_t) slot].start (z.stream, p);
        else pool[(size_t) slot].start (z.buf, p);
        pool[(size_t) slot].age = ++ageCounter;
        heldSlot[(size_t) note] = slot; heldAge[(size_t) note] = ageCounter;
    }
    void apply (const mmmidi::Event& e) noexcept
    {
        switch (e.kind)
        {
            case mmmidi::Kind::NoteOn:
                if (e.value == 0) { if (sustain) pending[e.number] = true; else releaseNote (e.number); }
                else noteOn (e.number, e.value);
                break;
            case mmmidi::Kind::NoteOff: if (sustain) pending[e.number] = true; else releaseNote (e.number); break;
            case mmmidi::Kind::AllNotesOff: releaseAll(); break;
            case mmmidi::Kind::Control:
                if (e.number == 64) { const bool down = e.value >= 64; if (sustain && ! down) { sustain = false; releasePending(); } else sustain = down; }
                else if (e.number == 123) releaseAll();
                else if (e.number == 120) { for (auto& v : pool) v.kill(); for (auto& v : ghosts) v.kill(); heldSlot.fill (-1); pending.fill (false); }
                else if (e.number == 121) { if (sustain) { sustain = false; releasePending(); } }
                break;
            default: break;
        }
    }
    void mix (float* out, int frames) noexcept
    {
        for (int k = 0; k < voices; ++k) if (pool[(size_t) k].isActive()) pool[(size_t) k].render (out, frames, underruns);
        for (int k = 0; k < mmsampler::kMaxVoices; ++k) if (ghosts[(size_t) k].isActive()) ghosts[(size_t) k].render (out, frames, underruns);
    }
public:
    SourceState sourceState() const noexcept { return state; }
    int activeVoices() const noexcept { int c = 0; for (int k = 0; k < voices; ++k) c += pool[(size_t) k].isActive(); return c; }
    uint32_t underrunCount() const noexcept { return underruns.load (std::memory_order_relaxed); }
    bool supports (const mmmidi::Event& e) const noexcept override
    {
        if (! mmmidi::valid (e)) return false;
        switch (e.kind)
        {
            case mmmidi::Kind::NoteOn: case mmmidi::Kind::NoteOff: case mmmidi::Kind::AllNotesOff: return true;
            case mmmidi::Kind::Control: return e.number == 64 || e.number == 120 || e.number == 121 || e.number == 123;
            default: return false;
        }
    }
    bool push (int64_t at, const mmmidi::Event& e) noexcept override
    {
        if (state != SourceState::Ready && state != SourceState::Playing) return false;
        if (mailbox.full()) { state = SourceState::MailboxOverflow; resetState(); mailbox.clear(); return false; }
        mailbox.push (at, e);
        return true;
    }
    void panic (SourceState reason) noexcept override { if (state == SourceState::Ready || state == SourceState::Playing) state = reason; resetState(); mailbox.clear(); }
    void rebind (uint64_t) noexcept override { resetState(); mailbox.clear(); }
    bool renderMono (float* output, int n, const mmrt::MonoSourceContext& context) noexcept override
    {
        if (! output || n <= 0 || n > mmrt::kMaxBlock) return false;
        std::fill_n (output, n, 0.0f);
        if (state != SourceState::Ready && state != SourceState::Playing) return false;
        if (shared->silenced.load (std::memory_order_acquire)) return fail (SourceState::HostMuted, output, n);
        if (context.sampleRate != preparedSampleRate) return fail (SourceState::RateChanged, output, n);
        if (shared->dormant (output, nullptr, n)) return true; // DAW-E3e: graph published, host not dispatching yet
        if (context.outputSample < shared->spanStart || context.outputSample > shared->spanEnd - n
            || (observed && context.outputSample != nextOutput)) return fail (SourceState::ClockMismatch, output, n);
        observed = true; nextOutput = context.outputSample + n; state = SourceState::Playing;
        int done = 0;
        while (mailbox.frontBefore (context.outputSample + n))
        {
            const auto slot = mailbox.pop();
            int offset = 0;
            if (slot.at < context.outputSample) shared->lateEvents.fetch_add (1, std::memory_order_relaxed);
            else offset = int (slot.at - context.outputSample);
            if (offset > done) mix (output + done, offset - done);
            done = std::max (done, offset);
            apply (slot.event);
        }
        if (done < n) mix (output + done, n - done);
        if (shared->silenced.load (std::memory_order_acquire)) return fail (SourceState::HostMuted, output, n);
        return true;
    }
};

// ---- DAW-E3b hosted plugin instrument (docs/spec/2026-11-05-plugin-host-design.md sections 3, 4, 7, 14) -------------------
// The control side (Main.cpp PluginSlots) publishes the instrument slot's HandoffClient here once its host is ready and
// clears it before the host is reconfigured/removed (the client is freed only after the engine rendered 2 more blocks).
struct PluginInstrumentLink
{
    std::atomic<mmph::HandoffClient*> client { nullptr };
    // audio thread writes, control thread reads (status)
    std::atomic<uint64_t> blocks { 0 }, silentBlocks { 0 }, lateEvents { 0 }, droppedEvents { 0 };
    // Offline render only: `bypassed` = the slot is bypassed/not running at render start, so the track renders silent (same
    // as playback) instead of failing; `failed` = the render's host did not answer (the render fails, design section 12).
    std::atomic<bool> bypassed { false }, failed { false };
};

// mmmidi::Event -> the 3 bytes + size of a MidiEvt (same mapping as MidiPortOutput.h).
inline mmph::MidiEvt toMidiEvt (const mmmidi::Event& e, uint32_t offset) noexcept
{
    mmph::MidiEvt m {};
    m.offset = offset;
    const uint8_t ch = uint8_t (e.channel & 15);
    m.data[1] = e.number; m.data[2] = uint8_t (e.value & 127); m.data[3] = 3;
    switch (e.kind)
    {
        case mmmidi::Kind::NoteOff: m.data[0] = uint8_t (0x80 | ch); break;
        case mmmidi::Kind::NoteOn: m.data[0] = uint8_t (0x90 | ch); break;
        case mmmidi::Kind::Control: m.data[0] = uint8_t (0xb0 | ch); break;
        case mmmidi::Kind::PolyPressure: m.data[0] = uint8_t (0xa0 | ch); break;
        case mmmidi::Kind::PitchBend: m.data[0] = uint8_t (0xe0 | ch); m.data[1] = uint8_t (e.value & 127); m.data[2] = uint8_t ((e.value >> 7) & 127); break;
        case mmmidi::Kind::Program: m.data[0] = uint8_t (0xc0 | ch); m.data[1] = uint8_t (e.value & 127); m.data[2] = 0; m.data[3] = 2; break;
        case mmmidi::Kind::ChannelPressure: m.data[0] = uint8_t (0xd0 | ch); m.data[1] = uint8_t (e.value & 127); m.data[2] = 0; m.data[3] = 2; break;
        case mmmidi::Kind::AllNotesOff: m.data[0] = uint8_t (0xb0 | ch); m.data[1] = 123; m.data[2] = 0; break;
    }
    return m;
}

// A hosted VST3 instrument as the track's source (stereo). The SourceHost routes the track's MIDI here exactly like the
// built-in synth/sampler (mailbox, same span checks). Every `frames` samples (the slot's handoff block = the device buffer
// size) the source starts a block: it takes the mailbox events due inside that block, writes them with sample offsets into
// the handoff block (HandoffClient::process, capped at the region's maxMidi, excess dropped and counted) and plays the
// host's answer for the previous block. So a note-on at offset k of block b sounds from sample k of block b+1: the slot's
// latency is exactly one block (reported for PDC, DAW-E6). With device spans of exactly `frames` this holds for every
// event; an event that arrives after its block was sent plays at offset 0 of the next block and is counted late. No host
// (not ready yet, killed, being restarted): silence, events consumed (no stale notes later). Forced/user bypass and mix
// are the client's (dry = silence for an instrument). Offline render: `lockstep` sends each segment and waits for its own
// answer (zero latency, deterministic; deadline per segment, failure -> failed(), the render fails visibly).
// DAW-G2 multi-output: the slot carries 2 channels per active output bus (bus 0 = this track, channels 0/1). Each extra bus b
// is played by a PluginInstrumentBusSource on its own (linked) track. One segment cache holds every bus of the current
// engine block: whichever of the linked sources the engine renders first produces the block, the others copy their bus from
// it (the engine renders linked sources serially, MonoSource::linked), so every bus covers exactly the same samples.
constexpr int kPluginMaxOutputs = 8; // stereo output buses per hosted instrument (16 channels, within mmph::kMaxChannels)
class PluginInstrumentSource final : public HostedSource
{
    friend class SourceHost;
    friend class RackInstrumentSource;
    friend class PluginInstrumentBusSource;
    MailboxCore mailbox;
    std::shared_ptr<PluginInstrumentLink> link;
    const int outputs = 1;                // buses this source plays (bus 0 + taps), fixed at construction
    std::unique_ptr<float[]> blockBuf;     // host answer per channel (2 x outputs) + one discard channel, kMaxBlock each
    std::unique_ptr<float[]> segBuf;       // current engine segment per channel (2 x outputs), kMaxBlock each
    int64_t segAt = -1;                    // audio thread: output sample of the cached segment (-1 = none)
    int segN = 0;
    bool segOk = false;
    int taps = 0;                          // control side, before the graph is published
    std::array<mmph::MidiEvt, mmph::kMaxMidi> midi {};
    uint32_t pos = 0, blockLen = 0;
    int64_t nextOutput = 0;
    bool observed = false;
    SourceState state = SourceState::Ready;
    bool lockstep = false;
    int64_t deadlineMs = 2000;
    std::atomic<bool> failedFlag { false };

    PluginInstrumentSource (mmrt::Engine& engine, std::shared_ptr<HostShared> s, uint32_t t, std::shared_ptr<PluginInstrumentLink> l, int outs = 1)
        : HostedSource (engine, std::move (s), t), link (std::move (l)), outputs (outs < 1 ? 1 : (outs > kPluginMaxOutputs ? kPluginMaxOutputs : outs)),
          blockBuf (new float[(size_t) (2 * outputs + 1) * mmrt::kMaxBlock]()), segBuf (new float[(size_t) (2 * outputs) * mmrt::kMaxBlock]()) {}

    int channels() const noexcept { return 2 * outputs; }
    float* blk (int c) noexcept { return blockBuf.get() + (size_t) c * mmrt::kMaxBlock; }
    float* discard() noexcept { return blk (2 * outputs); }
    float* seg (int c) noexcept { return segBuf.get() + (size_t) c * mmrt::kMaxBlock; }
    void zeroSeg (int from, int n) noexcept { for (int c = 0; c < channels(); ++c) std::fill_n (seg (c) + from, n - from, 0.0f); }

    bool fail (SourceState reason, int n) noexcept
    {
        state = reason; shared->noteFailure (reason); mailbox.clear(); zeroSeg (0, n); pos = 0; return false;
    }
    // Collects mailbox events before `end` as MidiEvt with offsets relative to `start` (late ones at 0, counted).
    int collect (int64_t start, int64_t end, int count = 0) noexcept
    {
        while (mailbox.frontBefore (end))
        {
            const auto slot = mailbox.pop();
            uint32_t offset = 0;
            if (slot.at < start) { link->lateEvents.fetch_add (1, std::memory_order_relaxed); shared->lateEvents.fetch_add (1, std::memory_order_relaxed); }
            else offset = uint32_t (slot.at - start);
            if (count < mmph::kMaxMidi) midi[(size_t) count++] = toMidiEvt (slot.event, offset);
            else { link->droppedEvents.fetch_add (1, std::memory_order_relaxed); allOff = true; }
        }
        return count;
    }
    // Points the client's channels at `own` (this source's channels) and the discard line for any extra channel the slot has.
    int channelPtrs (const mmph::HandoffClient& c, float** ch, float* const* own) noexcept
    {
        const int nc = (int) c.channelCount();
        for (int i = 0; i < nc && i < mmph::kMaxChannels; ++i) { ch[i] = i < channels() ? own[i] : discard(); }
        std::fill_n (discard(), mmrt::kMaxBlock, 0.0f);
        return nc;
    }
    void renderLockstep (int n, int64_t at) noexcept
    {
        zeroSeg (0, n);
        const int count = collect (at, at + n);
        if (link->bypassed.load (std::memory_order_relaxed)) return; // bypassed at render start: silent, listed by the service
        auto* c = link->client.load (std::memory_order_acquire);
        if (failedFlag.load (std::memory_order_relaxed) || c == nullptr) { failedFlag.store (true, std::memory_order_release); link->failed.store (true); return; }
        if (c->userBypass.load (std::memory_order_relaxed) || c->forceBypass.load (std::memory_order_relaxed)) return; // dry = silence
        float m = c->mix.load (std::memory_order_relaxed);
        m = m >= 0.0f && m <= 1.0f ? m : (m > 1.0f ? 1.0f : 0.0f);
        float* own[2 * kPluginMaxOutputs];
        for (int i = 0; i < channels(); ++i) own[i] = seg (i);
        float* ch[mmph::kMaxChannels];
        channelPtrs (*c, ch, own);
        const auto until = std::chrono::steady_clock::now() + std::chrono::milliseconds (deadlineMs);
        int spins = 0;
        const bool ok = c->processLockstep (ch, n, [&]() -> bool
        {
            if (++spins < 256) std::this_thread::yield();
            else std::this_thread::sleep_for (std::chrono::microseconds (200));
            return std::chrono::steady_clock::now() < until;
        }, 1 << 30, midi.data(), count);
        if (! ok) { failedFlag.store (true, std::memory_order_release); link->failed.store (true); zeroSeg (0, n); return; }
        if (m != 1.0f) for (int c2 = 0; c2 < channels(); ++c2) { float* x = seg (c2); for (int i = 0; i < n; ++i) x[i] *= m; }
    }
    // Produces every bus of the engine segment [outputSample, +n) once (the first linked source asking does it).
    bool ensure (int n, const mmrt::MonoSourceContext& context) noexcept
    {
        if (segAt == context.outputSample && segN == n) return segOk;
        segAt = context.outputSample; segN = n;
        segOk = produce (n, context);
        return segOk;
    }
    bool produce (int n, const mmrt::MonoSourceContext& context) noexcept
    {
        if (state != SourceState::Ready && state != SourceState::Playing) { zeroSeg (0, n); return false; }
        if (shared->silenced.load (std::memory_order_acquire)) return fail (SourceState::HostMuted, n);
        if (context.sampleRate != preparedSampleRate) return fail (SourceState::RateChanged, n);
        if (shared->dormant (seg (0), seg (1), n)) { for (int c = 2; c < channels(); ++c) std::fill_n (seg (c), n, 0.0f); return true; } // DAW-E3e
        if (context.outputSample < shared->spanStart || context.outputSample > shared->spanEnd - n
            || (observed && context.outputSample != nextOutput)) return fail (SourceState::ClockMismatch, n);
        observed = true; nextOutput = context.outputSample + n; state = SourceState::Playing;
        if (lockstep) { renderLockstep (n, context.outputSample); return true; }
        int done = 0;
        while (done < n)
        {
            if (pos == 0 && ! startBlock (context.outputSample + done))
            {   // no host: silence for the rest of this call, events due in it are consumed (never played late)
                collect (context.outputSample + done, context.outputSample + n);
                zeroSeg (done, n);
                link->silentBlocks.fetch_add (1, std::memory_order_relaxed);
                return true;
            }
            const int run = std::min (n - done, int (blockLen - pos));
            for (int c = 0; c < channels(); ++c) std::copy_n (blk (c) + pos, run, seg (c) + done);
            done += run;
            pos += uint32_t (run);
            if (pos == blockLen) pos = 0;
        }
        return true;
    }
    // A tap of bus `bus` (>= 1): the bus's samples of the current segment. A failure is reported once, by the main source.
    bool renderBus (int bus, float* l, float* r, int n, const mmrt::MonoSourceContext& context) noexcept
    {
        if (! l || ! r || n <= 0 || n > mmrt::kMaxBlock) return false;
        ensure (n, context);
        if (bus < 1 || bus >= outputs) { std::fill_n (l, n, 0.0f); std::fill_n (r, n, 0.0f); return true; }
        std::copy_n (seg (2 * bus), n, l);
        std::copy_n (seg (2 * bus + 1), n, r);
        return true;
    }
public:
    bool supports (const mmmidi::Event& e) const noexcept override { return mmmidi::valid (e); } // the plugin interprets every channel message
    bool push (int64_t at, const mmmidi::Event& e) noexcept override
    {
        if (state != SourceState::Ready && state != SourceState::Playing) return false;
        // Excess is dropped and counted (design section 4), never fatal; a dropped event may be a note-off, so the next
        // block starts with all-notes-off (no stuck note).
        if (mailbox.full()) { link->droppedEvents.fetch_add (1, std::memory_order_relaxed); allOff = true; return false; }
        mailbox.push (at, e);
        return true;
    }
    // Panic/rebind: drop queued events and tell the plugin to release every note at the start of the next block.
    void panic (SourceState reason) noexcept override { if (state == SourceState::Ready || state == SourceState::Playing) state = reason; mailbox.clear(); allOff = true; }
    void rebind (uint64_t) noexcept override { mailbox.clear(); allOff = true; }
    SourceState sourceState() const noexcept { return state; }
    bool failed() const noexcept { return failedFlag.load (std::memory_order_acquire); }
    // Offline render only (control side, before the render starts).
    void setLockstep (int64_t deadline) noexcept { lockstep = true; deadlineMs = deadline < 1 ? 1 : deadline; }

    bool renderMono (float* output, int n, const mmrt::MonoSourceContext&) noexcept override { if (output && n > 0) std::fill_n (output, n, 0.0f); return false; }
    bool stereo() const noexcept override { return true; }
    bool linked() const noexcept override { return taps > 0; } // DAW-G2: rendered serially with its bus taps
    int outputCount() const noexcept { return outputs; }
    bool renderStereo (float* l, float* r, int n, const mmrt::MonoSourceContext& context) noexcept override
    {
        if (! l || ! r || n <= 0 || n > mmrt::kMaxBlock) return false;
        const bool ok = ensure (n, context);
        std::copy_n (seg (0), n, l);
        std::copy_n (seg (1), n, r);
        return ok;
    }
private:
    bool allOff = false;
    // Sends block [t0, t0 + frames) to the host and puts the host's answer for the previous block in the block buffers.
    bool startBlock (int64_t t0) noexcept
    {
        auto* c = link->client.load (std::memory_order_acquire);
        if (c == nullptr) { allOff = false; return false; }
        const uint32_t frames = c->latencySamples();
        if (frames == 0 || frames > (uint32_t) mmrt::kMaxBlock) return false;
        blockLen = frames;
        int count = 0;
        if (allOff)
        {   // CC 123 + CC 120 on every channel at offset 0, before this block's events (they fit: 32 of the 1024)
            for (uint8_t ch = 0; ch < 16; ++ch)
            {
                mmph::MidiEvt a {}; a.data[0] = uint8_t (0xb0 | ch); a.data[1] = 123; a.data[3] = 3; midi[(size_t) count++] = a;
                a.data[1] = 120; midi[(size_t) count++] = a;
            }
            allOff = false;
        }
        count = collect (t0, t0 + frames, count);
        float* own[2 * kPluginMaxOutputs];
        for (int i = 0; i < channels(); ++i) { own[i] = blk (i); std::fill_n (own[i], frames, 0.0f); }
        float* ch[mmph::kMaxChannels];
        channelPtrs (*c, ch, own);
        c->process (ch, (int) frames, midi.data(), count);
        link->blocks.fetch_add (1, std::memory_order_relaxed);
        return true;
    }
};

// DAW-G2: output bus `bus` (>= 1) of a multi-output hosted instrument, played on its own linked track (mixer channel). It
// owns nothing: it copies its bus from the instrument's segment cache (same block, same samples, same latency as bus 0).
// Takes no MIDI (the instrument track does). Created on the control side before the graph is published.
class PluginInstrumentBusSource final : public mmrt::MonoSource
{
    std::shared_ptr<PluginInstrumentSource> main;
    const int bus;
public:
    PluginInstrumentBusSource (std::shared_ptr<PluginInstrumentSource> m, int b)
        : MonoSource (m->ownerToken, m->preparedSampleRate), main (std::move (m)), bus (b) {}
    int outputBus() const noexcept { return bus; }
    bool linked() const noexcept override { return true; }
    bool stereo() const noexcept override { return true; }
    bool renderMono (float* output, int n, const mmrt::MonoSourceContext&) noexcept override { if (output && n > 0) std::fill_n (output, n, 0.0f); return false; }
    bool renderStereo (float* l, float* r, int n, const mmrt::MonoSourceContext& context) noexcept override { return main->renderBus (bus, l, r, n, context); }
};

// MX-racksc cp1: an instrument rack on one track. ONE source (so the track keeps one mailbox, one instrument slot and the
// existing dispatch) fans each note to the hosted instruments (one PluginInstrumentSource child per plugin slot, each with its
// own link/handoff client) according to the published mmrack::Snapshot, and sums the children's stereo outputs at the layer's
// gain. Per-note zone fades scale the forwarded velocity; the layer gain (macro-folded) is the output gain of the layer's slot
// (the first non-pass-through layer that names the slot). The voice cap steals with note-offs to every child. The snapshot is
// built on the control thread (compileRackSnapshot) and published through a lock-free triple buffer: the callback only reads.
class RackInstrumentSource final : public HostedSource
{
    friend class SourceHost;
    static constexpr int kKids = mmrack::kHostedLimit;
    std::array<std::shared_ptr<PluginInstrumentSource>, kKids> kids {};
    int nKids = 0;
    // triple buffer: control owns `wIdx`, audio owns `rIdx`, `mid` = the free buffer index | 4 when it holds a new snapshot
    std::array<mmrack::Snapshot, 3> bufs {};
    std::atomic<uint32_t> mid { 2 };
    uint32_t wIdx = 0;                     // control thread only
    uint32_t rIdx = 1;                     // audio thread only
    mmrack::Voices voices;                 // audio thread only
    int cfgCap = -1;
    mmrack::Policy cfgPolicy = mmrack::Policy::DropOldest;
    std::array<float, kKids> prevGain {};
    std::unique_ptr<float[]> tmp;
    std::atomic<uint64_t> routedNotes { 0 }, unroutedNotes { 0 };

    RackInstrumentSource (mmrt::Engine& engine, std::shared_ptr<HostShared> s, uint32_t t) : HostedSource (engine, std::move (s), t),
        tmp (new float[2 * (size_t) mmrt::kMaxBlock]()) { prevGain.fill (-1.0f); }

    const mmrack::Snapshot& snap() noexcept
    {
        if (mid.load (std::memory_order_relaxed) & 4u) rIdx = mid.exchange (rIdx, std::memory_order_acq_rel) & 3u;
        const auto& s = bufs[rIdx];
        if (s.voiceCap != cfgCap || s.policy != cfgPolicy) { voices.configure (s.voiceCap, s.policy); cfgCap = s.voiceCap; cfgPolicy = s.policy; }
        return s;
    }
    void broadcast (int64_t at, const mmmidi::Event& e) noexcept { for (int i = 0; i < nKids; ++i) kids[(size_t) i]->push (at, e); }
public:
    // Control thread only (one writer): builds nothing here, just publishes `s` (a value copy) for the next callback.
    void publish (const mmrack::Snapshot& s) noexcept
    {
        bufs[wIdx] = s;
        wIdx = mid.exchange (wIdx | 4u, std::memory_order_acq_rel) & 3u;
    }
    int hosted() const noexcept { return nKids; }
    const std::shared_ptr<PluginInstrumentSource>& kid (int i) const noexcept { return kids[(size_t) i]; }
    uint64_t routed() const noexcept { return routedNotes.load (std::memory_order_relaxed); }
    uint64_t unrouted() const noexcept { return unroutedNotes.load (std::memory_order_relaxed); }
    uint64_t droppedVoices() const noexcept { return voices.dropped(); } // tests only (audio-thread state, read when idle)
    bool supports (const mmmidi::Event& e) const noexcept override { return mmmidi::valid (e); }
    bool push (int64_t at, const mmmidi::Event& e) noexcept override
    {
        const auto& s = snap();
        const bool on = e.kind == mmmidi::Kind::NoteOn && e.value > 0;
        if (! on)
        {
            if (e.kind == mmmidi::Kind::NoteOff || e.kind == mmmidi::Kind::NoteOn) voices.noteOff (e.number);
            broadcast (at, e); // note-offs, CC, bend, pressure, program: every hosted layer sees them
            return true;
        }
        std::array<mmrack::Hit, mmrack::kMaxLayers> hits;
        const int n = mmrack::route (s, e.number, e.value, hits);
        if (n == 0) { unroutedNotes.fetch_add (1, std::memory_order_relaxed); return true; }
        std::array<int, mmrack::kMaxVoices> stolen;
        int stolenN = 0;
        const int started = voices.noteOn (e.number, n, stolen, stolenN);
        for (int k = 0; k < stolenN; ++k)
        {
            mmmidi::Event off = e; off.kind = mmmidi::Kind::NoteOff; off.number = (uint8_t) stolen[(size_t) k]; off.value = 0;
            broadcast (at, off);
        }
        for (int i = 0; i < started; ++i)
        {
            const auto& h = hits[(size_t) i];
            if (h.slot < 0 || h.slot >= nKids) continue;
            const float lg = s.layers[(size_t) h.layer].gain;
            const float zone = lg > 0.0f ? h.gain / lg : 0.0f;   // the zone fade alone; the layer gain is the output gain
            if (zone <= 0.0f) continue;
            mmmidi::Event on2 = e;
            on2.value = (decltype (on2.value)) std::clamp ((int) std::lround (e.value * std::min (zone, 1.0f)), 1, 127);
            kids[(size_t) h.slot]->push (at, on2);
            routedNotes.fetch_add (1, std::memory_order_relaxed);
        }
        return true;
    }
    void panic (SourceState reason) noexcept override { for (int i = 0; i < nKids; ++i) kids[(size_t) i]->panic (reason); voices.reset(); }
    void rebind (uint64_t g) noexcept override { for (int i = 0; i < nKids; ++i) kids[(size_t) i]->rebind (g); voices.reset(); }
    bool renderMono (float* output, int n, const mmrt::MonoSourceContext&) noexcept override { if (output && n > 0) std::fill_n (output, n, 0.0f); return false; }
    bool stereo() const noexcept override { return true; }
    bool renderStereo (float* l, float* r, int n, const mmrt::MonoSourceContext& context) noexcept override
    {
        if (! l || ! r || n <= 0 || n > mmrt::kMaxBlock) return false;
        const auto& s = snap();
        std::fill_n (l, n, 0.0f); std::fill_n (r, n, 0.0f);
        bool ok = true;
        float* tl = tmp.get(); float* tr = tl + mmrt::kMaxBlock;
        for (int i = 0; i < nKids; ++i)
        {
            ok = kids[(size_t) i]->renderStereo (tl, tr, n, context) && ok; // always rendered: the child consumes its mailbox
            float g = 0.0f;
            for (int j = 0; j < s.layerCount && j < mmrack::kMaxLayers; ++j)
                if (! s.layers[(size_t) j].passThrough && s.layers[(size_t) j].slot == i) { g = s.layers[(size_t) j].gain; break; }
            float from = prevGain[(size_t) i] < 0.0f ? g : prevGain[(size_t) i];
            prevGain[(size_t) i] = g;
            const float step = (g - from) / (float) n;
            for (int k = 0; k < n; ++k) { const float f = from + step * (float) k; l[k] += tl[k] * f; r[k] += tr[k] * f; }
        }
        return ok;
    }
};

class SourceHost
{
    const std::shared_ptr<mmmidi::Handoff> handoff;
    std::atomic<uint64_t> expected;
    std::atomic<bool> transitioning { false }; // control side: funnel cancel in progress
    uint64_t bound = 0;                         // audio thread only: generation the sources are bound to
    mmrt::Engine& engine;
    const std::shared_ptr<HostShared> shared = std::make_shared<HostShared>();
    std::array<std::shared_ptr<HostedSource>, kHostMaxSources> sources {};
    size_t count = 0;
    std::atomic<bool> active { false }, retired { false };
    mmrepeat::Repeater repeater; // audio thread only (dispatch): R14xb note repeat on the output-sample clock
    SourceHost (mmrt::Engine& e, std::shared_ptr<mmmidi::Handoff> h, uint64_t g) : handoff (std::move (h)), expected (g), bound (g), engine (e) {}
public:
    // Control thread. The host must not outlive the engine; the caller owns both lifetimes.
    static std::shared_ptr<SourceHost> create (mmrt::Engine& engine, std::shared_ptr<mmmidi::Handoff> handoff, uint64_t generation, std::string& error)
    {
        error.clear();
        if (engine.monoSourceOwner() == 0) { error = "instrument sources unavailable"; return {}; }
        if (! handoff || generation == 0 || handoff->generation() != generation) { error = "invalid instrument generation"; return {}; }
        return std::shared_ptr<SourceHost> (new SourceHost (engine, std::move (handoff), generation));
    }
    // Control thread, before activate() only. The source array is immutable afterwards.
    bool canAdd (uint32_t track, std::string& error) const
    {
        error.clear();
        if (active.load() || retired.load()) { error = "host already active"; return false; }
        if (track == 0 || count == kHostMaxSources) { error = "invalid or too many instrument tracks"; return false; }
        for (size_t i = 0; i < count; ++i) if (sources[i]->track == track) { error = "duplicate instrument track"; return false; }
        return true;
    }
    // DAW-D10: a live multisampler on `track` (shares the source cap and duplicate-track rule with synths).
    std::shared_ptr<LiveSamplerSource> addSampler (uint32_t track, const std::vector<SamplerZoneSpec>& zones, int voices, std::string& error)
    {
        if (! canAdd (track, error)) return {};
        auto s = LiveSamplerSource::build (engine, shared, track, zones, voices, error);
        if (! s) return {};
        sources[count++] = s;
        return s;
    }
    std::shared_ptr<LiveSynthSource> addSource (uint32_t track, const Parameters& parameters, std::string& error)
    {
        if (! canAdd (track, error)) return {};
        auto s = std::shared_ptr<LiveSynthSource> (new LiveSynthSource (engine, shared, track));
        if (! s->synth.prepare (track, expected.load (std::memory_order_acquire), engine.sampleRate(), parameters)) { error = "invalid instrument parameters or sample rate"; return {}; }
        sources[count++] = s;
        return s;
    }
    // DAW-E3b: a hosted plugin instrument on `track`; `link` is published/cleared by the plugin slot owner (Main PluginSlots).
    // DAW-G2: `outputs` = stereo output buses the source plays (1 = main only; the slot must be configured with as many).
    std::shared_ptr<PluginInstrumentSource> addPlugin (uint32_t track, std::shared_ptr<PluginInstrumentLink> link, std::string& error, int outputs = 1)
    {
        if (! canAdd (track, error)) return {};
        if (! link) { error = "missing plugin instrument link"; return {}; }
        if (outputs < 1 || outputs > kPluginMaxOutputs) { error = "invalid plugin instrument outputs"; return {}; }
        auto s = std::shared_ptr<PluginInstrumentSource> (new PluginInstrumentSource (engine, shared, track, std::move (link), outputs));
        sources[count++] = s;
        return s;
    }
    // MX-racksc: an instrument rack on `track`: one hosted plugin instrument per link (at most mmrack::kHostedLimit, slot
    // index = position in `links`); the rack source is the track's single source. Publish snapshots with publish().
    std::shared_ptr<RackInstrumentSource> addRack (uint32_t track, const std::vector<std::shared_ptr<PluginInstrumentLink>>& links, std::string& error)
    {
        if (! canAdd (track, error)) return {};
        if (links.empty() || links.size() > (size_t) mmrack::kHostedLimit) { error = "invalid rack plugin slot count"; return {}; }
        auto r = std::shared_ptr<RackInstrumentSource> (new RackInstrumentSource (engine, shared, track));
        for (const auto& l : links)
        {
            if (! l) { error = "missing plugin instrument link"; return {}; }
            r->kids[(size_t) r->nKids++] = std::shared_ptr<PluginInstrumentSource> (new PluginInstrumentSource (engine, shared, track, l, 1));
        }
        sources[count++] = r;
        return r;
    }
    // DAW-G2: the source of the linked track that plays output bus `bus` (1 .. outputs - 1) of `main` (added by this host).
    // Control thread, before activate() and before the graph holding it is published.
    std::shared_ptr<PluginInstrumentBusSource> addPluginOutput (const std::shared_ptr<PluginInstrumentSource>& main, int bus, std::string& error)
    {
        error.clear();
        if (active.load() || retired.load()) { error = "host already active"; return {}; }
        bool mine = false;
        for (size_t i = 0; i < count; ++i) if (sources[i] == main) mine = true;
        if (! main || ! mine) { error = "unknown plugin instrument"; return {}; }
        if (bus < 1 || bus >= main->outputs) { error = "plugin instrument output out of range"; return {}; }
        ++main->taps;
        return std::make_shared<PluginInstrumentBusSource> (main, bus);
    }
    bool activate() noexcept { if (count == 0 || retired.load()) return false; active.store (true, std::memory_order_release); return true; }
    // Control thread: the ONLY authorized cancel path (Stop/locate all-off). Bumps the Handoff generation and
    // publishes it as the expected owner; the callback then panics and rebinds every source once, no latch.
    // A Handoff cancel from anywhere else leaves `expected` behind and latches the mute.
    uint64_t cancelMidi() noexcept
    {
        transitioning.store (true, std::memory_order_release);
        const auto next = handoff->cancel();
        expected.store (next, std::memory_order_release);
        transitioning.store (false, std::memory_order_release);
        return next;
    }
    // Control thread: mute latch. Sources go silent and panic at their next render; reclamation is by graph replacement.
    // After retire() dispatch() no longer touches the Handoff, so the queue/clock owner can be restored.
    void retire() noexcept { retired.store (true, std::memory_order_release); shared->silenced.store (true, std::memory_order_release); }
    // Audio thread, exactly once per device span, before rt.render for the same frames.
    // Returns false when this host is not (or no longer) the current owner: all sources are muted and panicked
    // in this callback, but the Handoff clock still advanced (global output time) unless retired.
    // Events for non-instrument tracks go to `hardware(e, offset)` (never both); `observe` feeds the Handoff
    // debug observer exactly like Handoff::process.
    // `repeat` (R14xb, optional): the note-repeat settings cell; while enabled, note-ons for its target track are retriggered on
    // this span's output-sample clock (NoteRepeat.h) and the matching note-off ends the run. nullptr = no repeat (previous behaviour).
    template <typename Hardware> bool dispatch (int frames, bool observe, Hardware&& hardware, const mmrepeat::Cell* repeat = nullptr) noexcept
    {
        if (! active.load (std::memory_order_acquire) || retired.load (std::memory_order_acquire)) return false;
        shared->dispatches.fetch_add (1, std::memory_order_relaxed);
        const auto exp = expected.load (std::memory_order_acquire);
        if (exp != bound && ! shared->silenced.load (std::memory_order_relaxed)) // authorized cancel: panic once, no latch
        {
            for (size_t i = 0; i < count; ++i) sources[i]->rebind (exp);
            bound = exp;
            repeater.clear(); // the sources were just silenced: held runs end without note-offs
        }
        const auto start = int64_t (handoff->outputClock());
        shared->spanStart = start; shared->spanEnd = start + frames; shared->spanValid = true;
        auto targetOf = [&] (uint32_t track) noexcept -> HostedSource* {
            for (size_t i = 0; i < count; ++i) if (sources[i]->track == track) return sources[i].get();
            return nullptr;
        };
        auto deliver = [&] (HostedSource* target, const mmmidi::Event& e, int64_t at) noexcept {
            if (! target->supports (e)) { shared->unsupported.fetch_add (1, std::memory_order_relaxed); return; }
            if (target->push (at, e)) shared->routed.fetch_add (1, std::memory_order_relaxed);
        };
        auto repeated = [&] (const mmmidi::Event& e, int64_t at) noexcept { if (auto* t = targetOf (e.track)) deliver (t, e, at); };
        repeater.begin (repeat, engine.sampleRate(), start, repeated);
        // Always call: a refused/stale owner still advances the GLOBAL clock (silenced is a latch, generations never return).
        const bool current = handoff->processExpected (frames, exp, observe, [&] (const mmmidi::Event& e, int offset) noexcept {
                HostedSource* target = targetOf (e.track);
                if (! target) { hardware (e, offset); return; }
                const int64_t at = start + offset;
                repeater.flush (at, repeated); // generated hits before this event keep the mailbox in time order
                if (repeater.intercept (e, at, repeated)) return;
                deliver (target, e, at);
            });
        if (current) repeater.flush (start + frames, repeated);
        else repeater.clear();
        if (current && ! shared->silenced.load (std::memory_order_acquire)) return true;
        if (! current && ! shared->silenced.load (std::memory_order_relaxed)
            && (transitioning.load (std::memory_order_acquire) || expected.load (std::memory_order_acquire) != exp))
        {   // a funnel cancel is in flight or published: silence now, rebind on the next span, do not latch
            for (size_t i = 0; i < count; ++i) sources[i]->rebind (bound);
            return false;
        }
        if (! shared->silenced.load (std::memory_order_relaxed))
        {
            shared->silenced.store (true, std::memory_order_release);
            shared->refusals.fetch_add (1, std::memory_order_relaxed);
        }
        for (size_t i = 0; i < count; ++i) sources[i]->panic (SourceState::HostMuted);
        return false;
    }
    bool dispatch (int frames) noexcept
    {
        return dispatch (frames, false, [this] (const mmmidi::Event&, int) noexcept { shared->unknownTrack.fetch_add (1, std::memory_order_relaxed); });
    }
    const HostShared& stats() const noexcept { return *shared; }
    // Tests only (audio-thread state, read when no callback runs): the note repeater.
    const mmrepeat::Repeater& noteRepeat() const noexcept { return repeater; }
    // DAW-E3e (control thread, status only): summed counters of the hosted plugin instruments' links (atomics).
    struct PluginStats { int sources = 0, connected = 0; uint64_t blocks = 0, silentBlocks = 0, lateEvents = 0, droppedEvents = 0; };
    PluginStats pluginStats() const noexcept
    {
        PluginStats p;
        auto add = [&p] (const PluginInstrumentSource* s)
        {
            const auto& l = *s->link;
            ++p.sources;
            if (l.client.load (std::memory_order_acquire) != nullptr) ++p.connected;
            p.blocks += l.blocks.load (std::memory_order_relaxed); p.silentBlocks += l.silentBlocks.load (std::memory_order_relaxed);
            p.lateEvents += l.lateEvents.load (std::memory_order_relaxed); p.droppedEvents += l.droppedEvents.load (std::memory_order_relaxed);
        };
        for (size_t i = 0; i < count; ++i)
        {
            if (auto* s = dynamic_cast<const PluginInstrumentSource*> (sources[i].get())) add (s);
            else if (auto* r = dynamic_cast<const RackInstrumentSource*> (sources[i].get()))
                for (int k = 0; k < r->hosted(); ++k) add (r->kid (k).get());
        }
        return p;
    }
};

// Publication guard for the one live SourceHost (DAW-D8c checkpoint 2a, still no Main/service caller).
// Audio thread: with() bumps an in-flight counter, reads the raw pointer, runs f, drops the counter (no
// allocation, locks or waits). Control thread: publish() once; unpublish() = clear pointer, retire (mute),
// wait until no callback is inside with(), then hand the owning shared_ptr back for control-side reclamation.
class HostSlot
{
    std::atomic<SourceHost*> ptr { nullptr };
    std::atomic<int> inFlight { 0 };
    std::shared_ptr<SourceHost> owner; // control thread only
public:
    bool publish (std::shared_ptr<SourceHost> host)
    {
        if (! host || owner) return false;
        owner = std::move (host);
        ptr.store (owner.get(), std::memory_order_seq_cst);
        return true;
    }
    template <typename F> bool with (F&& f) noexcept
    {
        inFlight.fetch_add (1, std::memory_order_seq_cst);
        auto* p = ptr.load (std::memory_order_seq_cst);
        if (p) f (*p);
        inFlight.fetch_sub (1, std::memory_order_seq_cst);
        return p != nullptr;
    }
    // Returns the host once no callback can still reference it; empty if none was published or the
    // wait timed out (the host then stays owned by the slot, muted, and unpublish may be retried).
    std::shared_ptr<SourceHost> unpublish (std::chrono::milliseconds timeout = std::chrono::milliseconds (2000))
    {
        if (! owner) return {};
        ptr.store (nullptr, std::memory_order_seq_cst);
        owner->retire();
        const auto deadline = std::chrono::steady_clock::now() + timeout;
        while (inFlight.load (std::memory_order_seq_cst) != 0)
        {
            if (std::chrono::steady_clock::now() > deadline) return {};
            std::this_thread::yield();
        }
        return std::move (owner);
    }
    // Control thread only: the owned host (null if none published). Valid until unpublish() returns it.
    SourceHost* controlHost() const noexcept { return owner.get(); }
    bool published() const noexcept { return ptr.load (std::memory_order_acquire) != nullptr; }
};

// DAW-D8c checkpoint 6: offline instrument feed. Builds the SAME SourceHost/LiveSynthSource on a PRIVATE Handoff over the
// offline render's own Engine (never the live Engine's Handoff or sources) and dispatches it once per rendered chunk,
// pushing each event just before the chunk that contains it. `score` times are output-clock samples relative to the
// render start (clock 0 = OfflineSpec::start), sorted ascending, exactly like live midiBatch. Used only by OfflineRender.
class OfflineSourceFeed final : public mmrt::OfflineFeed
{
public:
    // `voice` (DAW-D9) overrides the feed-wide `p` for that track; unset = `p`.
    // DAW-D10 cp4d-3d: a set `sampler` makes the track a multisampler (zones already resolved to ClipBuf); an unready page fails the render.
    // DAW-E3b: a set `plugin` makes the track a hosted plugin instrument in lockstep (the render's own host, published on
    // the link by the service before audio is pulled); no answer within the deadline fails the render.
    struct Track { std::string graphId; uint32_t midiTrack; std::optional<Parameters> voice {}; std::optional<std::vector<SamplerZoneSpec>> sampler {}; int samplerVoices = 8;
                   std::shared_ptr<PluginInstrumentLink> plugin {};
                   std::vector<std::pair<std::string, int>> outputs {}; // DAW-G2: plugin only: {linked graph track, output bus >= 1}
                   // MX-racksd: non-empty = an instrument rack: one render link per hosted slot (rack slot k = plugin slot -1 - k) routed by rackSnap
                   std::vector<std::shared_ptr<PluginInstrumentLink>> rackLinks {}; mmrack::Snapshot rackSnap {}; };
    OfflineSourceFeed (std::vector<Track> t, std::vector<mmmidi::Event> s, Parameters p = {}) : tracks (std::move (t)), score (std::move (s)), parameters (p) {}
    std::string attach (mmrt::Engine& engine, mmrt::GraphSpec& graph) override
    {
        if (tracks.empty()) return "no instrument tracks";
        for (size_t i = 1; i < score.size(); ++i) if (score[i].sample < score[i - 1].sample) return "instrument events must be sorted by time";
        for (const auto& e : score) if (e.sample < 0 || e.sample > mmmidi::kMaxSample) return "instrument event time out of range";
        std::string error;
        handoff = std::make_shared<mmmidi::Handoff>();
        host = SourceHost::create (engine, handoff, handoff->generation(), error);
        if (! host) return error;
        for (const auto& t : tracks)
        {
            auto spec = std::find_if (graph.tracks.begin(), graph.tracks.end(), [&] (const mmrt::TrackSpec& s) { return s.id == t.graphId; });
            if (spec == graph.tracks.end()) return "unknown graph track";
            if (spec->instrument) return "graph track already has an instrument";
            if (t.sampler)
            {
                // Offline renders read fully resident samples only: a streamed zone could miss a block, and a miss offline is
                // an export failure (after()), never silence. The caller resolves offline zones to ClipBufs.
                for (const auto& z : *t.sampler) if (z.stream) return "streamed sampler zones cannot render offline";
                auto s = host->addSampler (t.midiTrack, *t.sampler, t.samplerVoices, error);
                if (! s) return error;
                samplers.push_back (s);
                spec->instrument = s;
            }
            else if (! t.rackLinks.empty())
            {
                auto r = host->addRack (t.midiTrack, t.rackLinks, error);
                if (! r) return error;
                r->publish (t.rackSnap);
                for (int k = 0; k < r->hosted(); ++k) { r->kid (k)->setLockstep (2000); plugins.push_back (r->kid (k)); }
                spec->instrument = r;
            }
            else if (t.plugin)
            {
                auto s = host->addPlugin (t.midiTrack, t.plugin, error, outputsFor (t));
                if (! s) return error;
                s->setLockstep (2000);
                plugins.push_back (s);
                spec->instrument = s;
                if (! attachOutputs (*host, s, t.outputs, graph, error)) return error;
            }
            else spec->instrument = host->addSource (t.midiTrack, t.voice.value_or (parameters), error);
            if (! spec->instrument) return error;
        }
        for (const auto& e : score) // every event must map to an instrument track: hardware routing does not exist offline
            if (std::none_of (tracks.begin(), tracks.end(), [&] (const Track& t) { return t.midiTrack == e.track; })) return "instrument event for an unknown track";
        if (! host->activate()) return "instrument host cannot activate";
        return {};
    }
    bool before (int frames) override
    {
        if (! host || frames < 1 || frames > mmrt::kMaxBlock) return false;
        const int64_t end = int64_t (handoff->outputClock()) + frames;
        while (next < score.size() && score[next].sample < end)
        {
            size_t count = 1; // push in small batches; the queue is bounded and drained each chunk
            while (next + count < score.size() && count < 256 && score[next + count].sample < end) ++count;
            if (! handoff->pushBatch (score.data() + next, count)) return false;
            next += count;
        }
        return host->dispatch (frames);
    }
    // A sample page that was not ready is an export error, never silence.
    bool after() override
    {
        for (const auto& s : samplers) if (s->underrunCount() != 0) return false;
        for (const auto& s : plugins) if (s->failed()) return false; // DAW-E3b: a hosted instrument that did not answer
        return true;
    }
    const HostShared* stats() const noexcept { return host ? &host->stats() : nullptr; }
    uint64_t consumed() const noexcept { return handoff ? handoff->consumedEvents() : 0; }
    // DAW-G2: buses a plugin instrument with these linked outputs plays (1 + the highest linked bus).
    static int outputsFor (const Track& t) noexcept
    {
        int n = 1;
        for (const auto& o : t.outputs) n = std::max (n, o.second + 1);
        return n;
    }
    // DAW-G2 (live instrumentPrepare and offline attach): each linked graph track gets the tap of its bus as its source.
    static bool attachOutputs (SourceHost& host, const std::shared_ptr<PluginInstrumentSource>& main,
                               const std::vector<std::pair<std::string, int>>& outputs, mmrt::GraphSpec& graph, std::string& error)
    {
        for (const auto& [id, bus] : outputs)
        {
            auto spec = std::find_if (graph.tracks.begin(), graph.tracks.end(), [&] (const mmrt::TrackSpec& s) { return s.id == id; });
            if (spec == graph.tracks.end()) { error = "unknown linked output track"; return false; }
            if (spec->instrument) { error = "linked output track already has a source"; return false; }
            spec->instrument = host.addPluginOutput (main, bus, error);
            if (! spec->instrument) return false;
        }
        return true;
    }
private:
    std::vector<Track> tracks;
    std::vector<mmmidi::Event> score;
    Parameters parameters;
    std::shared_ptr<mmmidi::Handoff> handoff;
    std::shared_ptr<SourceHost> host;
    std::vector<std::shared_ptr<LiveSamplerSource>> samplers;
    std::vector<std::shared_ptr<PluginInstrumentSource>> plugins;
    size_t next = 0;
};
}
