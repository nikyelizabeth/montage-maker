// Real-time core of mm-audio-service (task DAW-B3). Header only, standard C++17, no JUCE: the same code runs in the
// service's audio callback and in the headless test program (test/rt_test.cpp).
//
// Threads
//   control thread (pipe loop): builds graphs, writes parameters, pushes transport/graph commands (Controller).
//   audio thread (device callback, or the control thread itself while no device runs: Engine::driven() == false).
// Real-time rules for everything marked "audio thread" below (checked by review, see ../README.md, and by the
// allocation counter in rt_test): no locks, no allocation, no I/O, no unbounded loops, no waiting. All memory the
// callback touches is preallocated (Engine members) or immutable once published (Graph).
//
// Data flow
//   parameters (gain/pan/mute/solo, master): atomic slots; a newer value simply replaces an older one, so a flood of
//     10,000 changes costs 10,000 atomic stores and the last value wins (this is the "coalesce" queue-full policy).
//   transport + graph swap: a lock-free single-producer/single-consumer ring (4096 commands). They are never dropped:
//     when the ring is full the CONTROL thread waits (never the audio thread) and gives up with an error after a timeout.
//   graph: immutable snapshot built off-thread, published by a Swap command, applied at an exact sample, old graph
//     crossfaded out over kCrossfadeSamples, then freed by the control thread (the audio thread never frees).
// Everything that depends on time is a function of the absolute output sample count, never of the callback size, so the
// mix is identical (bit for bit) for any buffer size.
#pragma once

#include <algorithm>
#include <array>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <memory>
#include <optional>
#include <string>
#include <thread>
#include <vector>

namespace mmrt
{
constexpr int kMaxTracks = 64;
constexpr int kMaxClipsPerTrack = 256;
constexpr int kMaxClipsTotal = 2048;
constexpr uint32_t kQueueCapacity = 4096; // power of two
constexpr int kPendingCapacity = 256;
constexpr int kMaxBlock = 4096;
constexpr int kCrossfadeSamples = 128; // graph swap rule: linear crossfade old -> new over exactly this many samples
constexpr int kSlewSamples = 256;      // gain/pan changes glide at 1/256 per sample (no zipper noise, block independent)
constexpr int64_t kMaxSample = (int64_t) 1 << 40;
constexpr float kMaxGain = 4.0f;       // +12 dB

enum class Source : uint8_t { Sine, Click, Dc };

struct Clip
{
    int64_t start = 0;  // timeline sample where the clip begins
    int64_t length = 1; // samples
    Source source = Source::Sine;
    float freq = 440.0f;
    float amp = 0.5f;
};

struct Track
{
    int slot = -1;
    std::vector<Clip> clips; // sorted by start
};

// Immutable once handed to the engine.
struct Graph
{
    uint32_t gen = 0;
    std::vector<Track> tracks;
    std::atomic<bool> applied { false }; // set by the audio thread after the graph became current
};

struct ParamSlot
{
    std::atomic<float> gain { 1.0f }, pan { 0.0f };
    std::atomic<bool> mute { false }, solo { false };
    std::atomic<bool> snap { true }; // new tenant: the smoothed state jumps to the target instead of gliding
};

enum class CmdType : uint8_t { Play, Stop, Locate, Loop, Swap };

struct Command
{
    CmdType type = CmdType::Play;
    bool flag = false;     // Loop: enabled
    int64_t at = -1;       // output sample at which to apply; < 0 = at the start of the next block
    int64_t a = 0, b = 0;  // Locate: a = position. Loop: a = start, b = end
    Graph* graph = nullptr;
};

struct Stats
{
    uint64_t blocks = 0, lateCommands = 0, overruns = 0, swaps = 0;
    double cpuAvg = 0.0;  // busy time / available time since the previous stats() call
    double cpuPeak = 0.0; // worst single callback since the previous stats() call
    int64_t clock = 0, playhead = 0;
    bool playing = false;
    uint32_t graphGen = 0;
};

// Position report from the audio thread to the control thread (ARCH-1). A single-writer seqlock: the writer (the device callback or
// the null-device thread) stores the playhead, the host time of that moment and the playing flag as ONE consistent triple with
// plain atomic stores, never waiting for anything; the reader (control thread) retries if it caught a write in progress and gives
// up (returns false) after a few tries rather than ever blocking the writer.
class ClockSnap
{
public:
    void publish (int64_t playhead, int64_t hostNs, bool playing) noexcept
    {
        const uint32_t s = seq.load (std::memory_order_relaxed);
        seq.store (s + 1, std::memory_order_relaxed);
        std::atomic_thread_fence (std::memory_order_release);
        pos.store (playhead, std::memory_order_relaxed);
        ns.store (hostNs, std::memory_order_relaxed);
        play.store (playing, std::memory_order_relaxed);
        seq.store (s + 2, std::memory_order_release);
    }

    // false = nothing published yet, or the writer was busy on every try.
    bool read (int64_t& playhead, int64_t& hostNs, bool& playing) const noexcept
    {
        for (int tries = 0; tries < 64; ++tries)
        {
            const uint32_t s1 = seq.load (std::memory_order_acquire);
            if ((s1 & 1u) != 0) continue;
            playhead = pos.load (std::memory_order_relaxed);
            hostNs = ns.load (std::memory_order_relaxed);
            playing = play.load (std::memory_order_relaxed);
            std::atomic_thread_fence (std::memory_order_acquire);
            if (seq.load (std::memory_order_relaxed) == s1) return s1 != 0;
        }
        return false;
    }

private:
    std::atomic<uint32_t> seq { 0 };
    std::atomic<int64_t> pos { 0 }, ns { 0 };
    std::atomic<bool> play { false };
};

inline void panGains (float pan, float& l, float& r)
{
    const double a = ((double) pan + 1.0) * 0.78539816339744830962; // pi/4: constant power, centre = 0.7071 each
    l = (float) std::cos (a);
    r = (float) std::sin (a);
}

class Engine
{
public:
    Engine()
    {
        scratchMono.assign (kMaxBlock, 0.0f);
        scratchL.assign (kMaxBlock, 0.0f);
        scratchR.assign (kMaxBlock, 0.0f);
        for (auto& s : state) s = SlotState {};
    }

    // ---------- control thread ----------
    ParamSlot& slot (int i) { return slots[(size_t) i]; }
    std::atomic<float> masterGain { 1.0f };

    // Not while driven.
    void setSampleRate (double sr) { rate = sr; }
    double sampleRate() const { return rate; }

    // The owner sets this to true BEFORE a device starts calling render() and to false AFTER it stopped. While false the
    // control thread is the only consumer and calls service() to apply commands.
    void setDriven (bool d) { drivenFlag.store (d); }
    bool driven() const { return drivenFlag.load(); }

    bool tryPush (const Command& c)
    {
        const uint32_t h = head.load (std::memory_order_relaxed);
        const uint32_t t = tail.load (std::memory_order_acquire);
        if (h - t >= kQueueCapacity) return false;
        ring[h & (kQueueCapacity - 1)] = c;
        head.store (h + 1, std::memory_order_release);
        return true;
    }

    // Idle consumer: apply every command that is due at the current clock. Only while !driven().
    void service()
    {
        drain();
        applyDue (clockPos);
        publish();
    }

    // Any thread: the playhead / transport flag as of the end of the last rendered block (plain atomic loads, no side effects;
    // unlike stats() this does not touch the CPU-load window).
    int64_t publishedPlayhead() const { return playheadMirror.load (std::memory_order_relaxed); }
    bool publishedPlaying() const { return playingMirror.load (std::memory_order_relaxed); }

    uint32_t currentGen() const { return curGen.load(); }
    uint32_t fadingGen() const { return oldGen.load(); }

    Stats stats()
    {
        Stats s;
        s.blocks = blocksDone.load();
        s.lateCommands = late.load();
        s.overruns = overrunCount.load();
        s.swaps = swapCount.load();
        const uint64_t busy = busyNs.load(), budget = budgetNs.load();
        s.cpuAvg = budget > winBudget ? (double) (busy - winBusy) / (double) (budget - winBudget) : 0.0;
        winBusy = busy;
        winBudget = budget;
        s.cpuPeak = (double) cpuPeak.exchange (0.0f);
        s.clock = clockMirror.load();
        s.playhead = playheadMirror.load();
        s.playing = playingMirror.load();
        s.graphGen = curGen.load();
        return s;
    }

    std::atomic<double> budgetScale { 1.0 }; // tests: shrink the time budget to provoke overrun counting

    // ---------- audio thread ----------
    // Renders n frames of stereo. n of any size; processed in pieces of at most kMaxBlock.
    void render (float* outL, float* outR, int n)
    {
        const auto t0 = std::chrono::steady_clock::now();
        int off = 0;
        while (off < n)
        {
            const int m = std::min (kMaxBlock, n - off);
            renderBlock (outL + off, outR + off, m);
            off += m;
        }
        const auto ns = (uint64_t) std::chrono::duration_cast<std::chrono::nanoseconds> (std::chrono::steady_clock::now() - t0).count();
        const double budget = std::max (1.0, (double) n * 1.0e9 / rate * budgetScale.load (std::memory_order_relaxed));
        busyNs.fetch_add (ns, std::memory_order_relaxed);
        budgetNs.fetch_add ((uint64_t) budget, std::memory_order_relaxed);
        const float load = (float) ((double) ns / budget);
        if (load > cpuPeak.load (std::memory_order_relaxed)) cpuPeak.store (load, std::memory_order_relaxed);
        if ((double) ns > budget) overrunCount.fetch_add (1, std::memory_order_relaxed);
    }

private:
    struct SlotState
    {
        float gain = 0.0f, pan = 0.0f, pl = 0.70710678f, pr = 0.70710678f;
    };
    struct Targets
    {
        float gain[kMaxTracks], pan[kMaxTracks];
    };

    // -- queue --
    std::array<Command, kQueueCapacity> ring {};
    std::atomic<uint32_t> head { 0 }, tail { 0 };
    std::array<Command, kPendingCapacity> pending {};
    int pendingCount = 0;

    // -- state owned by the audio thread (or by the control thread while not driven) --
    double rate = 48000.0;
    int64_t clockPos = 0;
    int64_t playhead = 0;
    bool playing = false;
    bool loopOn = false;
    int64_t loopStart = 0, loopEnd = 0;
    Graph* cur = nullptr;
    Graph* old = nullptr;
    int fadePos = 0;
    std::array<SlotState, kMaxTracks> state {};
    SlotState masterState { 1.0f, 0.0f, 1.0f, 1.0f };
    std::array<ParamSlot, kMaxTracks> slots {};
    std::vector<float> scratchMono, scratchL, scratchR;

    // -- published for other threads --
    std::atomic<bool> drivenFlag { false };
    std::atomic<uint32_t> curGen { 0 }, oldGen { 0 };
    std::atomic<int64_t> clockMirror { 0 }, playheadMirror { 0 };
    std::atomic<bool> playingMirror { false };
    std::atomic<uint64_t> blocksDone { 0 }, late { 0 }, overrunCount { 0 }, swapCount { 0 }, busyNs { 0 }, budgetNs { 0 };
    std::atomic<float> cpuPeak { 0.0f };
    uint64_t winBusy = 0, winBudget = 0; // control thread only

    void publish()
    {
        clockMirror.store (clockPos, std::memory_order_relaxed);
        playheadMirror.store (playhead, std::memory_order_relaxed);
        playingMirror.store (playing, std::memory_order_relaxed);
    }

    bool pop (Command& c)
    {
        const uint32_t t = tail.load (std::memory_order_relaxed);
        if (t == head.load (std::memory_order_acquire)) return false;
        c = ring[t & (kQueueCapacity - 1)];
        tail.store (t + 1, std::memory_order_release);
        return true;
    }

    // Moves commands from the ring into the small time-sorted pending list. Stops when the list is full: the rest waits
    // in the ring (still in order), nothing is dropped.
    void drain()
    {
        Command c;
        while (pendingCount < kPendingCapacity && pop (c))
        {
            if (c.at < 0) c.at = clockPos;
            else if (c.at < clockPos) { late.fetch_add (1, std::memory_order_relaxed); c.at = clockPos; }
            int i = pendingCount;
            while (i > 0 && pending[(size_t) i - 1].at > c.at) { pending[(size_t) i] = pending[(size_t) i - 1]; --i; }
            pending[(size_t) i] = c;
            ++pendingCount;
        }
    }

    void apply (const Command& c)
    {
        switch (c.type)
        {
            case CmdType::Play: playing = true; break;
            case CmdType::Stop: playing = false; break;
            case CmdType::Locate: playhead = c.a; break;
            case CmdType::Loop: loopStart = c.a; loopEnd = c.b; loopOn = c.flag; break;
            case CmdType::Swap:
                if (c.graph != nullptr)
                {
                    old = cur; // a swap during a fade abandons the older graph (it is no longer referenced here)
                    oldGen.store (old != nullptr ? old->gen : 0);
                    cur = c.graph;
                    curGen.store (cur->gen);
                    cur->applied.store (true);
                    fadePos = 0;
                    swapCount.fetch_add (1, std::memory_order_relaxed);
                }
                break;
        }
    }

    void applyDue (int64_t now)
    {
        int used = 0;
        while (used < pendingCount && pending[(size_t) used].at <= now) { apply (pending[(size_t) used]); ++used; }
        if (used > 0)
        {
            std::memmove (&pending[0], &pending[(size_t) used], sizeof (Command) * (size_t) (pendingCount - used));
            pendingCount -= used;
        }
    }

    void computeTargets (Targets& t) const
    {
        bool anySolo = false;
        if (cur != nullptr)
            for (auto& tr : cur->tracks)
                if (slots[(size_t) tr.slot].solo.load (std::memory_order_relaxed)) { anySolo = true; break; }
        for (int i = 0; i < kMaxTracks; ++i)
        {
            auto& s = slots[(size_t) i];
            const bool audible = ! s.mute.load (std::memory_order_relaxed) && (! anySolo || s.solo.load (std::memory_order_relaxed));
            t.gain[i] = audible ? std::clamp (s.gain.load (std::memory_order_relaxed), 0.0f, kMaxGain) : 0.0f;
            t.pan[i] = std::clamp (s.pan.load (std::memory_order_relaxed), -1.0f, 1.0f);
        }
    }

    void fillClip (const Clip& c, int64_t pos0, int n, float* mono) const
    {
        const int64_t a = std::max (pos0, c.start);
        const int64_t b = std::min (pos0 + n, c.start + c.length);
        if (a >= b) return;
        switch (c.source)
        {
            case Source::Dc:
                for (int64_t p = a; p < b; ++p) mono[p - pos0] += c.amp;
                break;
            case Source::Click:
                if (c.start >= pos0 && c.start < pos0 + n) mono[c.start - pos0] += c.amp;
                break;
            case Source::Sine:
                for (int64_t p = a; p < b; ++p)
                {
                    const double cycles = std::fmod ((double) (p - c.start) * (double) c.freq / rate, 1.0);
                    mono[p - pos0] += c.amp * (float) std::sin (6.283185307179586 * cycles);
                }
                break;
        }
    }

    // Adds the graph's mix of [pos0, pos0+n) into L/R. `st` is advanced (callers pass a copy when mixing a fading graph).
    void mixGraph (const Graph* g, std::array<SlotState, kMaxTracks>& st, const Targets& tg, float* L, float* R, int n, int64_t pos0)
    {
        float* mono = scratchMono.data();
        const float step = 1.0f / (float) kSlewSamples;
        for (auto& tr : g->tracks)
        {
            std::memset (mono, 0, sizeof (float) * (size_t) n);
            for (auto& c : tr.clips)
            {
                if (c.start >= pos0 + n) break; // sorted by start
                fillClip (c, pos0, n, mono);
            }
            auto& s = st[(size_t) tr.slot];
            const float tgG = tg.gain[tr.slot], tgP = tg.pan[tr.slot];
            for (int i = 0; i < n; ++i)
            {
                if (s.gain != tgG)
                {
                    const float d = tgG - s.gain;
                    s.gain = d > step ? s.gain + step : (d < -step ? s.gain - step : tgG);
                }
                if (s.pan != tgP)
                {
                    const float d = tgP - s.pan;
                    s.pan = d > step ? s.pan + step : (d < -step ? s.pan - step : tgP);
                    panGains (s.pan, s.pl, s.pr);
                }
                const float v = mono[i] * s.gain;
                L[i] += v * s.pl;
                R[i] += v * s.pr;
            }
        }
    }

    void snapStates (const Targets& tg)
    {
        for (int i = 0; i < kMaxTracks; ++i)
        {
            auto& st = state[(size_t) i];
            st.gain = tg.gain[i];
            st.pan = tg.pan[i];
            panGains (st.pan, st.pl, st.pr);
        }
    }

    void renderSegment (float* L, float* R, int n)
    {
        std::memset (L, 0, sizeof (float) * (size_t) n);
        std::memset (R, 0, sizeof (float) * (size_t) n);
        Targets tg;
        computeTargets (tg);
        for (int i = 0; i < kMaxTracks; ++i)
            if (slots[(size_t) i].snap.exchange (false, std::memory_order_relaxed))
            {
                state[(size_t) i].gain = tg.gain[i];
                state[(size_t) i].pan = tg.pan[i];
                panGains (state[(size_t) i].pan, state[(size_t) i].pl, state[(size_t) i].pr);
            }
        if (playing)
        {
            if (cur != nullptr && old == nullptr) mixGraph (cur, state, tg, L, R, n, playhead);
            else if (cur != nullptr)
            {
                // Fading: render the old graph from a copy of the state so the shared smoothing advances once.
                std::array<SlotState, kMaxTracks> copy = state;
                float* xl = scratchL.data();
                float* xr = scratchR.data();
                std::memset (xl, 0, sizeof (float) * (size_t) n);
                std::memset (xr, 0, sizeof (float) * (size_t) n);
                mixGraph (old, copy, tg, xl, xr, n, playhead);
                mixGraph (cur, state, tg, L, R, n, playhead);
                for (int i = 0; i < n; ++i)
                {
                    const int k = fadePos + i;
                    const float w = k >= kCrossfadeSamples ? 1.0f : (float) (k + 1) / (float) kCrossfadeSamples;
                    L[i] = L[i] * w + xl[i] * (1.0f - w);
                    R[i] = R[i] * w + xr[i] * (1.0f - w);
                }
            }
            playhead += n;
        }
        else
            snapStates (tg);
        if (old != nullptr)
        {
            fadePos += n;
            if (fadePos >= kCrossfadeSamples) { old = nullptr; oldGen.store (0); }
        }
        // master: per-sample glide, then output
        const float step = 1.0f / (float) kSlewSamples;
        const float mt = std::clamp (masterGain.load (std::memory_order_relaxed), 0.0f, kMaxGain);
        if (! playing) masterState.gain = mt;
        for (int i = 0; i < n; ++i)
        {
            if (masterState.gain != mt)
            {
                const float d = mt - masterState.gain;
                masterState.gain = d > step ? masterState.gain + step : (d < -step ? masterState.gain - step : mt);
            }
            L[i] *= masterState.gain;
            R[i] *= masterState.gain;
        }
    }

    // One block of at most kMaxBlock frames, cut into segments at command times and at the loop end.
    void renderBlock (float* L, float* R, int n)
    {
        drain();
        int done = 0;
        while (done < n)
        {
            applyDue (clockPos + done);
            if (playing && loopOn && loopEnd > loopStart && playhead >= loopEnd) playhead = loopStart;
            int seg = n - done;
            if (pendingCount > 0) seg = (int) std::min<int64_t> (seg, pending[0].at - (clockPos + done));
            if (playing && loopOn && loopEnd > loopStart) seg = (int) std::min<int64_t> (seg, loopEnd - playhead);
            if (seg < 1) seg = 1; // cannot happen (due commands were applied), kept as a guard against an endless loop
            renderSegment (L + done, R + done, seg);
            done += seg;
        }
        clockPos += n;
        blocksDone.fetch_add (1, std::memory_order_relaxed);
        publish();
    }
};

// ---------------------------------------------------------------------------------------------------------------
// Control side: builds graphs, assigns parameter slots, sends commands, frees graphs the audio thread is done with.
// All methods are for the control thread only.
struct TrackSpec
{
    std::string id;
    float gain = 1.0f, pan = 0.0f;
    bool mute = false, solo = false;
    std::vector<Clip> clips;
};

struct GraphSpec
{
    float master = 1.0f;
    std::vector<TrackSpec> tracks;
};

struct ParamUpdate
{
    std::optional<float> gain, pan;
    std::optional<bool> mute, solo;
};

class Controller
{
public:
    explicit Controller (Engine& e) : engine (e) {}

    // Whole-or-nothing: returns "" on success, otherwise the reason; on error the previous graph stays active and no
    // parameter of a live track has been touched.
    std::string setGraph (const GraphSpec& spec, int64_t atSample = -1)
    {
        if (spec.tracks.size() > (size_t) kMaxTracks) return "too many tracks";
        if (! (spec.master >= 0.0f && spec.master <= kMaxGain)) return "master gain out of range";
        size_t clips = 0;
        for (size_t i = 0; i < spec.tracks.size(); ++i)
        {
            auto& t = spec.tracks[i];
            if (t.id.empty() || t.id.size() > 128) return "bad track id";
            for (size_t j = 0; j < i; ++j)
                if (spec.tracks[j].id == t.id) return "duplicate track id";
            if (! (t.gain >= 0.0f && t.gain <= kMaxGain)) return "gain out of range";
            if (! (t.pan >= -1.0f && t.pan <= 1.0f)) return "pan out of range";
            if (t.clips.size() > (size_t) kMaxClipsPerTrack) return "too many clips on a track";
            clips += t.clips.size();
            for (auto& c : t.clips)
            {
                if (c.start < 0 || c.start > kMaxSample) return "clip start out of range";
                if (c.length < 1 || c.length > kMaxSample) return "clip length out of range";
                if (! (c.freq >= 1.0f && c.freq <= 20000.0f)) return "frequency out of range";
                if (! (c.amp >= 0.0f && c.amp <= 1.0f)) return "amplitude out of range";
            }
        }
        if (clips > (size_t) kMaxClipsTotal) return "too many clips";
        if (atSample > kMaxSample) return "sample position out of range";

        // Slot assignment: a track keeps its slot (and its smoothing state) across swaps.
        std::vector<std::pair<std::string, int>> next;
        std::array<bool, kMaxTracks> taken {};
        for (auto& t : spec.tracks)
        {
            int s = -1;
            for (auto& [id, slot] : model)
                if (id == t.id) { s = slot; break; }
            if (s >= 0) taken[(size_t) s] = true;
            next.emplace_back (t.id, s);
        }
        std::vector<bool> fresh (next.size(), false);
        std::array<bool, kMaxTracks> live {}; // slots the running graph still uses: avoided for new tracks when possible
        for (auto& [id, slot] : model) live[(size_t) slot] = true;
        for (size_t i = 0; i < next.size(); ++i)
            if (next[i].second < 0)
            {
                int s = 0;
                while (s < kMaxTracks && (taken[(size_t) s] || live[(size_t) s])) ++s;
                if (s >= kMaxTracks)
                {
                    s = 0;
                    while (s < kMaxTracks && taken[(size_t) s]) ++s;
                }
                if (s >= kMaxTracks) return "too many tracks";
                taken[(size_t) s] = true;
                next[i].second = s;
                fresh[i] = true;
            }

        auto g = std::make_unique<Graph>();
        g->gen = nextGen;
        for (size_t i = 0; i < spec.tracks.size(); ++i)
        {
            Track t;
            t.slot = next[i].second;
            t.clips = spec.tracks[i].clips;
            std::stable_sort (t.clips.begin(), t.clips.end(), [] (const Clip& a, const Clip& b) { return a.start < b.start; });
            g->tracks.push_back (std::move (t));
            if (fresh[i]) writeParams (next[i].second, spec.tracks[i], true); // not audible until the swap
        }
        Graph* raw = g.get();
        Command c;
        c.type = CmdType::Swap;
        c.at = atSample;
        c.graph = raw;
        if (! send (c)) return "engine busy: the command queue is full";
        ++nextGen;
        owned.push_back (std::move (g));
        model = std::move (next);
        for (size_t i = 0; i < spec.tracks.size(); ++i)
            if (! fresh[i]) writeParams (model[i].second, spec.tracks[i], false);
        engine.masterGain.store (spec.master);
        flushIdle();
        reclaim();
        return {};
    }

    std::string setTrack (const std::string& id, const ParamUpdate& u)
    {
        int s = -1;
        for (auto& [tid, slot] : model)
            if (tid == id) { s = slot; break; }
        if (s < 0) return "unknown track";
        if (u.gain && ! (*u.gain >= 0.0f && *u.gain <= kMaxGain)) return "gain out of range";
        if (u.pan && ! (*u.pan >= -1.0f && *u.pan <= 1.0f)) return "pan out of range";
        auto& p = engine.slot (s);
        if (u.gain) p.gain.store (*u.gain);
        if (u.pan) p.pan.store (*u.pan);
        if (u.mute) p.mute.store (*u.mute);
        if (u.solo) p.solo.store (*u.solo);
        return {};
    }

    std::string setMaster (float g)
    {
        if (! (g >= 0.0f && g <= kMaxGain)) return "master gain out of range";
        engine.masterGain.store (g);
        return {};
    }

    std::string play (int64_t at = -1) { return simple (CmdType::Play, at, 0, 0, false); }
    std::string stop (int64_t at = -1) { return simple (CmdType::Stop, at, 0, 0, false); }
    std::string locate (int64_t pos, int64_t at = -1)
    {
        if (pos < 0 || pos > kMaxSample) return "position out of range";
        return simple (CmdType::Locate, at, pos, 0, false);
    }
    std::string setLoop (int64_t start, int64_t end, bool enabled, int64_t at = -1)
    {
        if (start < 0 || end > kMaxSample || end <= start) return "bad loop range";
        const auto e = simple (CmdType::Loop, at, start, end, enabled);
        if (e.empty()) { loopStartSeen = start; loopEndSeen = end; loopOnSeen = enabled; }
        return e;
    }

    // Frees graphs the audio thread no longer references (never called from the audio thread).
    void reclaim()
    {
        const uint32_t c = engine.currentGen(); // read current first, then fading: see Engine::apply
        const uint32_t o = engine.fadingGen();
        owned.erase (std::remove_if (owned.begin(), owned.end(),
                                     [&] (const std::unique_ptr<Graph>& g) { return g->applied.load() && g->gen != c && g->gen != o; }),
                     owned.end());
    }

    size_t ownedGraphs() const { return owned.size(); }
    int trackCount() const { return (int) model.size(); }
    int64_t loopStartOf() const { return loopStartSeen; }
    int64_t loopEndOf() const { return loopEndSeen; }
    bool loopEnabled() const { return loopOnSeen; }
    int timeoutMs = 2000;

private:
    Engine& engine;
    std::vector<std::unique_ptr<Graph>> owned;
    std::vector<std::pair<std::string, int>> model; // track id -> slot (committed)
    uint32_t nextGen = 1;
    int64_t loopStartSeen = 0, loopEndSeen = 0;
    bool loopOnSeen = false;

    void writeParams (int slot, const TrackSpec& t, bool fresh)
    {
        auto& p = engine.slot (slot);
        p.gain.store (t.gain);
        p.pan.store (t.pan);
        p.mute.store (t.mute);
        p.solo.store (t.solo);
        if (fresh) p.snap.store (true);
    }

    void flushIdle()
    {
        if (! engine.driven()) engine.service();
    }

    // Transport and swap commands are never dropped: wait for room (control thread only), give up after timeoutMs.
    bool send (const Command& c)
    {
        const auto until = std::chrono::steady_clock::now() + std::chrono::milliseconds (timeoutMs);
        while (! engine.tryPush (c))
        {
            if (! engine.driven()) engine.service();
            else std::this_thread::sleep_for (std::chrono::milliseconds (1));
            if (std::chrono::steady_clock::now() > until) return false;
        }
        return true;
    }

    std::string simple (CmdType t, int64_t at, int64_t a, int64_t b, bool flag)
    {
        if (at > kMaxSample) return "sample position out of range";
        Command c;
        c.type = t;
        c.at = at;
        c.a = a;
        c.b = b;
        c.flag = flag;
        if (! send (c)) return "engine busy: the command queue is full";
        flushIdle();
        return {};
    }
};
} // namespace mmrt
