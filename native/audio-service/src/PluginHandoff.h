// DAW-E3 audio exchange between mm-audio-service and the plugin-host child (docs/spec/2026-11-05-plugin-host-design.md
// sections 3, 4, 12). Header only, standard C++17, no JUCE, no OS calls: the shared memory and the wake-up event are
// created by the caller (Win32 in PluginHostSupervisor.h, plain heap memory + a callback in the tests).
//
// Region (one per hosted slot chain, created by the service; the host maps it):
//   Header | ToHost slot x S | FromHost slot x S      (every part 64-byte aligned; S is a power of two, >= 2)
//   ToHost   : stamp (u64, written last with release), frames, midiCount, MIDI events [maxMidi], audio [ch][blockFrames]
//   FromHost : stamp (u64, written last by the host), audio [ch][blockFrames]
// Only FromHost and the header heartbeat are host-writable. Frames, channels, slots and MIDI caps come from the values
// negotiated at setup (RegionLayout), never from memory the host can write.
//
// Real-time rules for HandoffClient::process (audio thread): no allocation, no locks, no waiting, no OS calls except the
// caller's `post` callback (SetEvent). Block k is written into ToHost slot k%S and the host's output of block k-1 is read
// from FromHost slot (k-1)%S: steady-state latency is exactly one block (blockFrames samples). A missing, late, stale or
// odd-sized block means bypass for that block: the dry signal is played through a delay line of the same length, so
// latency and track alignment never change. Every bypass transition is a 32-sample linear fade. Host output is
// sanitised (NaN/Inf/denormal -> 0, clamp at +-kClamp) and counted.
#pragma once

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <memory>
#include <thread>
#include <type_traits>
#include <vector>

namespace mmph
{
constexpr uint32_t kMagic = 0x4D4D5048u; // "MMPH"
constexpr uint32_t kVersion = 1;
constexpr int kMaxChannels = 32;
constexpr int kMaxBlock = 4096;
constexpr int kMaxMidi = 1024;          // per block, design section 12
constexpr int kFade = 32;               // bypass transition, samples
constexpr float kClamp = 8.0f;          // +18 dBFS: anything louder from the host is clamped and counted

struct MidiEvt { uint32_t offset; uint8_t data[4]; }; // sample offset within the block, up to 3 MIDI bytes + size

struct Header
{
    uint32_t magic, version, generation, channels, blockFrames, slots, maxMidi, reserved;
    std::atomic<uint64_t> heartbeat;    // host increments it once per processed block and while idle
    std::atomic<uint32_t> hostReady;    // host sets 1 after it attached and prepared its plugins
    std::atomic<int32_t> latency;       // host-reported plugin latency in samples (untrusted, clamped by the reader)
    std::atomic<uint32_t> detail;       // host-reported failure detail (untrusted; logs/diagnostics only)
};

struct SlotStamp { std::atomic<uint64_t> stamp; uint32_t frames; uint32_t midiCount; };

static_assert (std::atomic<uint64_t>::is_always_lock_free, "64-bit atomics must be lock free (address-free in shared memory)");

inline size_t align64 (size_t v) { return (v + 63) & ~(size_t) 63; }

struct RegionLayout
{
    uint32_t channels = 2, blockFrames = 512, slots = 4, maxMidi = 0, generation = 1;
    size_t toHostStride = 0, fromHostStride = 0, toHostOff = 0, fromHostOff = 0, midiOff = 0, audioOff = 0, total = 0;

    // Validates the negotiated values and computes offsets. Returns false for anything out of range.
    bool compute()
    {
        if (channels < 1 || channels > (uint32_t) kMaxChannels) return false;
        if (blockFrames < 16 || blockFrames > (uint32_t) kMaxBlock) return false;
        if (slots < 2 || slots > 16 || (slots & (slots - 1)) != 0) return false;
        if (maxMidi > (uint32_t) kMaxMidi) return false;
        const size_t audio = sizeof (float) * channels * blockFrames;
        midiOff = align64 (sizeof (SlotStamp));
        audioOff = align64 (midiOff + sizeof (MidiEvt) * maxMidi);
        toHostStride = align64 (audioOff + audio);
        fromHostStride = align64 (align64 (sizeof (SlotStamp)) + audio);
        toHostOff = align64 (sizeof (Header));
        fromHostOff = toHostOff + toHostStride * slots;
        total = fromHostOff + fromHostStride * slots;
        return true;
    }
};

// Pointers into a mapped region. Indices are masked with (slots - 1).
struct RegionView
{
    uint8_t* base = nullptr;
    RegionLayout lay;

    Header* header() const { return reinterpret_cast<Header*> (base); }
    uint8_t* toHost (uint64_t seq) const { return base + lay.toHostOff + lay.toHostStride * (size_t) (seq & (lay.slots - 1)); }
    uint8_t* fromHost (uint64_t seq) const { return base + lay.fromHostOff + lay.fromHostStride * (size_t) (seq & (lay.slots - 1)); }
    static SlotStamp* stampOf (uint8_t* slot) { return reinterpret_cast<SlotStamp*> (slot); }
    MidiEvt* midiOf (uint8_t* toHostSlot) const { return reinterpret_cast<MidiEvt*> (toHostSlot + lay.midiOff); }
    float* toHostAudio (uint8_t* slot, uint32_t ch) const { return reinterpret_cast<float*> (slot + lay.audioOff) + (size_t) ch * lay.blockFrames; }
    float* fromHostAudio (uint8_t* slot, uint32_t ch) const { return reinterpret_cast<float*> (slot + align64 (sizeof (SlotStamp))) + (size_t) ch * lay.blockFrames; }

    // Service side, before the host starts: writes the header and clears every stamp.
    void initialise()
    {
        std::memset (base, 0, lay.total);
        auto* h = header();
        h->magic = kMagic; h->version = kVersion; h->generation = lay.generation;
        h->channels = lay.channels; h->blockFrames = lay.blockFrames; h->slots = lay.slots; h->maxMidi = lay.maxMidi;
        h->heartbeat.store (0); h->hostReady.store (0); h->latency.store (0); h->detail.store (0);
    }

    // Host side: the mapped header must match the values the host was started with (its command line).
    bool matches() const
    {
        const auto* h = header();
        return h->magic == kMagic && h->version == kVersion && h->generation == lay.generation && h->channels == lay.channels
            && h->blockFrames == lay.blockFrames && h->slots == lay.slots && h->maxMidi == lay.maxMidi;
    }
};

// Stamp value for block `seq` of region generation `gen`: a stale host from an older generation can never produce a
// stamp the current client accepts, even if it somehow wrote into the new region.
inline uint64_t stampFor (uint32_t gen, uint64_t seq) { return ((uint64_t) gen << 40) | ((seq + 1) & 0xFFFFFFFFFFull); }

// ---- service side: audio thread ------------------------------------------------------------------------------------------
struct ClientCounters
{
    std::atomic<uint64_t> blocks { 0 }, hostLate { 0 }, sanitised { 0 }, fades { 0 }, midiDropped { 0 }, oddBlocks { 0 };
};

class HandoffClient
{
public:
    using PostFn = void (*) (void* ctx);

    ClientCounters counters;

    // Control thread, before the client is used on the audio thread (or while it is detached).
    // `instrument`: the dry path is silence (an instrument has no input), not the input signal.
    // Allocates here (never on the audio thread).
    void prepare (uint32_t channels, uint32_t blockFrames, bool instrument)
    {
        nch = channels < 1 ? 1 : (channels > (uint32_t) kMaxChannels ? (uint32_t) kMaxChannels : channels);
        frames = blockFrames < 16 ? 16 : (blockFrames > (uint32_t) kMaxBlock ? (uint32_t) kMaxBlock : blockFrames);
        isInstrument = instrument;
        const size_t per = (size_t) nch * kMaxBlock;
        dly.reset (new float[(size_t) nch * frames]());
        dryBuf.reset (new float[per]());
        wetBuf.reset (new float[per]());
        dw = 0; wet = 0.0f; lastTarget = 0.0f; seq = 0; prevSent = false;
    }

    // Control thread: attaches a region (nullptr detaches). The audio thread sees it through one atomic load per call and
    // never a half-built region: the caller fully initialises the region and the host before publishing it.
    void attach (const RegionView* v, PostFn post, void* ctx)
    {
        postFn.store (post, std::memory_order_relaxed);
        postCtx.store (ctx, std::memory_order_relaxed);
        view.store (v, std::memory_order_release);
    }

    // Control thread: forces bypass (host died / blamed plugin / user bypass). Takes effect on the next block (faded).
    std::atomic<bool> forceBypass { false };
    // DAW-E3a2 (C8 controls): the user's bypass (separate from the forced one) and dry/wet 0..1. The output glides to
    // `mix` (or to dry when bypassed) over kFade samples against the same-latency dry line, so alignment never changes.
    std::atomic<bool> userBypass { false };
    std::atomic<float> mix { 1.0f };

    // Audio thread. `io` holds `nch` channel pointers of `n` frames, processed in place. MIDI (instruments) is copied into
    // the block, capped at the negotiated maxMidi; the excess is dropped and counted.
    void process (float* const* io, int n, const MidiEvt* midi = nullptr, int midiCount = 0)
    {
        if (n <= 0 || ! dly) return;
        counters.blocks.fetch_add (1, std::memory_order_relaxed);
        if (n > kMaxBlock) { counters.oddBlocks.fetch_add (1, std::memory_order_relaxed); return; } // never produced by the engine
        const RegionView* v = view.load (std::memory_order_acquire);
        const bool full = (uint32_t) n == frames;
        if (! full) counters.oddBlocks.fetch_add (1, std::memory_order_relaxed);

        // 1. send block `seq` (only full blocks go to the host; the output of an odd-sized block is the dry line)
        bool sentNow = false;
        if (v != nullptr && full && v->lay.channels == nch && v->lay.blockFrames == frames)
        {
            uint8_t* s = v->toHost (seq);
            auto* st = RegionView::stampOf (s);
            for (uint32_t c = 0; c < nch; ++c) std::memcpy (v->toHostAudio (s, c), io[c], sizeof (float) * (size_t) n);
            uint32_t mc = 0;
            if (midi != nullptr && midiCount > 0)
            {
                const uint32_t cap = v->lay.maxMidi;
                mc = (uint32_t) midiCount > cap ? cap : (uint32_t) midiCount;
                if ((uint32_t) midiCount > cap) counters.midiDropped.fetch_add ((uint64_t) midiCount - cap, std::memory_order_relaxed);
                MidiEvt* dst = v->midiOf (s);
                for (uint32_t i = 0; i < mc; ++i) { dst[i] = midi[i]; if (dst[i].offset >= (uint32_t) n) dst[i].offset = (uint32_t) n - 1; }
            }
            st->frames = (uint32_t) n;
            st->midiCount = mc;
            st->stamp.store (stampFor (v->lay.generation, seq), std::memory_order_release);
            if (auto p = postFn.load (std::memory_order_relaxed)) p (postCtx.load (std::memory_order_relaxed));
            sentNow = true;
        }

        // 2. dry line: input delayed by exactly `frames` samples (silence for instruments)
        for (uint32_t c = 0; c < nch; ++c) dryOut (c, io[c], n);
        dw = (uint32_t) (((uint64_t) dw + (uint32_t) n) % frames);

        // 3. the host's output of block seq-1, accepted only with the exact expected stamp
        bool haveWet = false;
        if (sentNow && prevSent)
        {
            uint8_t* o = v->fromHost (seq - 1);
            const uint64_t want = stampFor (v->lay.generation, seq - 1);
            haveWet = RegionView::stampOf (o)->stamp.load (std::memory_order_acquire) == want;
            if (haveWet)
            {
                uint64_t bad = 0;
                for (uint32_t c = 0; c < nch; ++c)
                {
                    const float* src = v->fromHostAudio (o, c);
                    float* w = wetOf (c);
                    for (int i = 0; i < n; ++i) w[i] = sanitise (src[i], bad);
                }
                if (bad) counters.sanitised.fetch_add (bad, std::memory_order_relaxed);
            }
            else counters.hostLate.fetch_add (1, std::memory_order_relaxed);
        }
        prevSent = sentNow;
        ++seq;

        // 4. mix. With the host's block available: glide toward wet (or toward dry when bypass is forced) over kFade
        // samples. Without it there is no wet signal to fade from (stale data is never repeated): the dry line is used
        // from the first sample of the block. Both paths have the same latency, so only the effect itself switches.
        float m = mix.load (std::memory_order_relaxed);
        m = m >= 0.0f && m <= 1.0f ? m : (m > 1.0f ? 1.0f : 0.0f); // NaN -> 0 (dry)
        const float target = haveWet && ! forceBypass.load (std::memory_order_relaxed) && ! userBypass.load (std::memory_order_relaxed) ? m : 0.0f;
        if (target != lastTarget) counters.fades.fetch_add (1, std::memory_order_relaxed);
        lastTarget = target;
        if (! haveWet)
        {
            for (uint32_t c = 0; c < nch; ++c) std::memcpy (io[c], dryOf (c), sizeof (float) * (size_t) n);
            wet = 0.0f;
            return;
        }
        float g = wet;
        for (int i = 0; i < n; ++i)
        {
            if (g != target) g = target > g ? std::fmin (target, g + 1.0f / kFade) : std::fmax (target, g - 1.0f / kFade);
            for (uint32_t c = 0; c < nch; ++c)
            {
                const float d = dryOf (c)[i];
                io[c][i] = g == 1.0f ? wetOf (c)[i] : d + (wetOf (c)[i] - d) * g;
            }
        }
        wet = g;
    }

    // Offline lockstep (render job thread, never a device callback): sends the block, waits until the host answers or the
    // deadline passes. Returns false on a timeout/crash: the render job must fail with a visible error (design section 12),
    // never bypass silently. Output latency is zero in lockstep (the block's own result is returned).
    template <typename WaitFn>
    bool processLockstep (float* const* io, int n, WaitFn&& waitStep, int maxSteps, const MidiEvt* midi = nullptr, int midiCount = 0)
    {
        const RegionView* v = view.load (std::memory_order_acquire);
        if (v == nullptr || (uint32_t) n > frames || n <= 0 || v->lay.channels != nch) return false;
        uint8_t* s = v->toHost (seq);
        auto* st = RegionView::stampOf (s);
        for (uint32_t c = 0; c < nch; ++c)
        {
            std::memcpy (v->toHostAudio (s, c), io[c], sizeof (float) * (size_t) n);
            if ((uint32_t) n < frames) std::memset (v->toHostAudio (s, c) + n, 0, sizeof (float) * (frames - (size_t) n));
        }
        uint32_t mc = 0;
        if (midi != nullptr && midiCount > 0)
        {
            mc = (uint32_t) midiCount > v->lay.maxMidi ? v->lay.maxMidi : (uint32_t) midiCount;
            if ((uint32_t) midiCount > mc) counters.midiDropped.fetch_add ((uint64_t) midiCount - mc, std::memory_order_relaxed);
            MidiEvt* dst = v->midiOf (s);
            for (uint32_t i = 0; i < mc; ++i) { dst[i] = midi[i]; if (dst[i].offset >= (uint32_t) n) dst[i].offset = (uint32_t) n - 1; }
        }
        st->frames = (uint32_t) n; st->midiCount = mc;
        const uint64_t want = stampFor (v->lay.generation, seq);
        st->stamp.store (want, std::memory_order_release);
        if (auto p = postFn.load (std::memory_order_relaxed)) p (postCtx.load (std::memory_order_relaxed));
        uint8_t* o = v->fromHost (seq);
        ++seq;
        for (int step = 0; RegionView::stampOf (o)->stamp.load (std::memory_order_acquire) != want; ++step)
        {
            if (step >= maxSteps) { counters.hostLate.fetch_add (1, std::memory_order_relaxed); return false; }
            // A waitStep returning bool may give up (false = deadline passed); a void one just waits a step.
            if constexpr (std::is_same_v<std::invoke_result_t<WaitFn&>, bool>)
            {
                if (! waitStep()) { counters.hostLate.fetch_add (1, std::memory_order_relaxed); return false; }
            }
            else waitStep();
        }
        uint64_t bad = 0;
        for (uint32_t c = 0; c < nch; ++c)
        {
            const float* src = v->fromHostAudio (o, c);
            for (int i = 0; i < n; ++i) io[c][i] = sanitise (src[i], bad);
        }
        if (bad) counters.sanitised.fetch_add (bad, std::memory_order_relaxed);
        return true;
    }

    uint32_t latencySamples() const { return frames; }

private:
    std::atomic<const RegionView*> view { nullptr };
    std::atomic<PostFn> postFn { nullptr };
    std::atomic<void*> postCtx { nullptr };
    uint32_t nch = 2, frames = 512;
    bool isInstrument = false;
    uint64_t seq = 0;
    bool prevSent = false;
    float wet = 0.0f, lastTarget = 0.0f;
    std::unique_ptr<float[]> dly, dryBuf, wetBuf; // dly: nch x frames ring; dry/wet: nch x kMaxBlock
    uint32_t dw = 0;
    float* dryOf (uint32_t c) { return dryBuf.get() + (size_t) c * kMaxBlock; }
    float* wetOf (uint32_t c) { return wetBuf.get() + (size_t) c * kMaxBlock; }

    static float sanitise (float x, uint64_t& bad)
    {
        if (! std::isfinite (x)) { ++bad; return 0.0f; }
        const float a = std::fabs (x);
        if (a != 0.0f && a < 1.0e-30f) return 0.0f; // denormal range: silent, not counted
        if (a > kClamp) { ++bad; return x > 0 ? kClamp : -kClamp; }
        return x;
    }

    // Delay line of exactly `frames` samples per channel (ring of `frames`): dryBuf[c] = input delayed by one block.
    void dryOut (uint32_t c, const float* in, int n)
    {
        float* ring = dly.get() + (size_t) c * frames;
        float* out = dryOf (c);
        uint32_t w = dw;
        for (int i = 0; i < n; ++i)
        {
            out[i] = isInstrument ? 0.0f : ring[w];
            ring[w] = in[i];
            if (++w == frames) w = 0;
        }
    }
};

// ---- engine adapter (DAW-E3a2, design section 14) ------------------------------------------------------------------------
// The engine cuts a callback block into segments of any size (command times, loop end); the handoff needs full blocks of
// `blockFrames`. Input is accumulated into a fixed block; when it is full the client processes it in place and the result
// becomes the next output block. Latency is exactly 2 x blockFrames (adapter + handoff) whatever the segment sizes.
// Buffers are allocated in prepare() (control/supervisor thread); process() never allocates, locks or waits.
class PluginInsert
{
public:
    HandoffClient* client = nullptr;

    // Control thread, before the insert is published to the audio thread. `c` is prepared with the same channels/frames.
    void prepare (HandoffClient* c, uint32_t channels, uint32_t blockFrames)
    {
        client = c;
        nch = channels < 1 ? 1 : (channels > (uint32_t) kMaxChannels ? (uint32_t) kMaxChannels : channels);
        frames = blockFrames < 16 ? 16 : (blockFrames > (uint32_t) kMaxBlock ? (uint32_t) kMaxBlock : blockFrames);
        acc.reset (new float[(size_t) nch * frames]());
        out.reset (new float[(size_t) nch * frames]());
        pos = 0;
        lockstep = false;
        failedFlag.store (false);
    }

    // DAW-E3a2 cp4 (design section 14, offline render): the render job's private engine calls process() on its own thread
    // (never a device callback). Each segment goes to the host in lockstep and its own result comes back: zero latency,
    // deterministic. Dry/wet uses the client's mix (constant over a render, no glide); a user/forced bypass gives the dry
    // signal. No answer within `deadlineMs` (crash, hang) = failed(): the segment stays dry and the render must fail.
    void prepareLockstep (HandoffClient* c, uint32_t channels, uint32_t blockFrames, int64_t deadlineMs = 2000)
    {
        prepare (c, channels, blockFrames);
        lockstep = true;
        deadline = deadlineMs < 1 ? 1 : deadlineMs;
    }
    bool failed() const { return failedFlag.load (std::memory_order_acquire); }

    // Audio thread: `io` holds `nch` channel pointers of `n` frames (any n), processed in place.
    void process (float* const* io, int n)
    {
        if (client == nullptr || ! acc) return;
        if (lockstep) { processLockstep (io, n); return; }
        int done = 0;
        while (done < n)
        {
            const int run = (int) std::min<uint32_t> ((uint32_t) (n - done), frames - pos);
            for (uint32_t c = 0; c < nch; ++c)
            {
                float* a = acc.get() + (size_t) c * frames + pos;
                float* o = out.get() + (size_t) c * frames + pos;
                float* x = io[c] + done;
                for (int i = 0; i < run; ++i) { const float v = x[i]; x[i] = o[i]; a[i] = v; }
            }
            done += run;
            pos += (uint32_t) run;
            if (pos == frames)
            {
                float* ch[kMaxChannels];
                for (uint32_t c = 0; c < nch; ++c) ch[c] = acc.get() + (size_t) c * frames;
                client->process (ch, (int) frames);
                acc.swap (out); // out = the processed block; acc is overwritten by the next input
                pos = 0;
            }
        }
    }

    uint32_t channels() const { return nch; }
    uint32_t latencySamples() const { return lockstep ? 0 : 2 * frames; }

private:
    uint32_t nch = 2, frames = 512, pos = 0;
    std::unique_ptr<float[]> acc, out;
    bool lockstep = false;
    int64_t deadline = 2000;
    std::atomic<bool> failedFlag { false };

    void processLockstep (float* const* io, int n)
    {
        if (failedFlag.load (std::memory_order_relaxed)) return; // dry; the render job fails on failed()
        const bool bypassed = client->userBypass.load (std::memory_order_relaxed) || client->forceBypass.load (std::memory_order_relaxed);
        if (bypassed) return;
        float m = client->mix.load (std::memory_order_relaxed);
        m = m >= 0.0f && m <= 1.0f ? m : (m > 1.0f ? 1.0f : 0.0f);
        int done = 0;
        while (done < n)
        {
            const int run = (int) std::min<uint32_t> ((uint32_t) (n - done), frames);
            float* ch[kMaxChannels];
            for (uint32_t c = 0; c < nch; ++c)
            {
                ch[c] = acc.get() + (size_t) c * frames; // acc = wet, out = dry copy of this segment
                std::memcpy (ch[c], io[c] + done, sizeof (float) * (size_t) run);
                std::memcpy (out.get() + (size_t) c * frames, io[c] + done, sizeof (float) * (size_t) run);
            }
            const auto until = std::chrono::steady_clock::now() + std::chrono::milliseconds (deadline);
            int spins = 0;
            const bool ok = client->processLockstep (ch, run, [&]() -> bool
            {
                if (++spins < 256) std::this_thread::yield();
                else std::this_thread::sleep_for (std::chrono::microseconds (200));
                return std::chrono::steady_clock::now() < until;
            }, 1 << 30);
            if (! ok) { failedFlag.store (true, std::memory_order_release); return; }
            for (uint32_t c = 0; c < nch; ++c)
            {
                const float* w = acc.get() + (size_t) c * frames;
                const float* d = out.get() + (size_t) c * frames;
                float* x = io[c] + done;
                for (int i = 0; i < run; ++i) x[i] = m == 1.0f ? w[i] : d[i] + (w[i] - d[i]) * m;
            }
            done += run;
        }
    }
};

// ---- host side (plugin-host process, its own processing thread; not real-time critical for the service) ---------------
// Processes ToHost blocks in sequence order. `proc(float* const* io, int nch, int frames, const MidiEvt*, int midiCount)`
// renders in place. `waitFn(int ms)` blocks on the wake-up event; returns false when the host should stop.
class HandoffServer
{
public:
    explicit HandoffServer (const RegionView& v) : view (v) {}

    // One pass: processes every block the service has published since the last call. Returns blocks processed.
    template <typename Proc>
    int pump (Proc&& proc)
    {
        int done = 0;
        float* chans[kMaxChannels];
        for (;;)
        {
            uint8_t* s = view.toHost (next);
            const uint64_t want = stampFor (view.lay.generation, next);
            auto* st = RegionView::stampOf (s);
            const uint64_t got = st->stamp.load (std::memory_order_acquire);
            if (got != want)
            {
                // the service may have moved on (we were too slow): skip to the newest published block of this slot ring
                // (DAW-E3b: the skipped blocks' MIDI is gone, so a held note's note-off may be lost: gap() tells the host to
                // send all-notes-off before the next block, never a stuck note).
                if (got > want && (got >> 40) == view.lay.generation) { next = (got & 0xFFFFFFFFFFull) - 1; gapFlag = true; ++gaps; continue; }
                break;
            }
            uint8_t* o = view.fromHost (next);
            const uint32_t n = st->frames > view.lay.blockFrames ? view.lay.blockFrames : st->frames;
            const uint32_t mc = st->midiCount > view.lay.maxMidi ? view.lay.maxMidi : st->midiCount;
            for (uint32_t c = 0; c < view.lay.channels; ++c)
            {
                chans[c] = view.fromHostAudio (o, c);
                std::memcpy (chans[c], view.toHostAudio (s, c), sizeof (float) * n);
            }
            proc (chans, (int) view.lay.channels, (int) n, view.midiOf (s), (int) mc);
            RegionView::stampOf (o)->stamp.store (want, std::memory_order_release);
            view.header()->heartbeat.fetch_add (1, std::memory_order_relaxed);
            ++next; ++done;
        }
        return done;
    }

    // DAW-E3b: true once after blocks were skipped (their MIDI was lost). Call from inside `proc` before using the MIDI.
    bool gap() { const bool g = gapFlag; gapFlag = false; return g; }
    uint64_t gaps = 0;

private:
    RegionView view;
    uint64_t next = 0;
    bool gapFlag = false;
};

// ---- DAW-E4a: plugin state mailbox (design section 10, "State control channel") ----------------------------------------
// One small shared section per host start (same generation as the audio region): StateHeader | payload window. The service
// moves an opaque state blob through the window in chunks, one request/reply round trip per chunk (req / rep auto-reset
// events, created by the caller). Never used on an audio thread. The host is untrusted: the service reads every
// host-written field ONCE, validates it, and only then copies; any violation is a protocol fault (the caller kills the
// host, crash path). Nobody here interprets the blob bytes.
constexpr uint32_t kStateMagic = 0x54534D4Du;              // "MMST"
constexpr uint32_t kStateVersion = 1;
constexpr uint32_t kStateCap = 16u * 1024u * 1024u;        // = PLUGIN_STATE_CAPS.stateBytes (src/shared/plugins/pluginState.ts)
constexpr uint32_t kStateWindow = 1024u * 1024u;           // payload bytes per round trip

enum StateOp : uint32_t { kOpGetBegin = 1, kOpGetChunk = 2, kOpSetBegin = 3, kOpSetChunk = 4, kOpSetCommit = 5 };
enum StateStatus : uint32_t { kStOk = 1, kStRefused = 2, kStTooLarge = 3 };

struct StateHeader
{
    uint32_t magic, version, generation, window;                  // service, written once before the host starts
    std::atomic<uint32_t> reqSeq; uint32_t op, reqOffset, reqBytes, reqTotal; // service; reqSeq published last (release)
    std::atomic<uint32_t> repSeq; uint32_t status, repBytes, repTotal;          // host; repSeq published last (release)
};
inline size_t stateMailboxBytes() { return align64 (sizeof (StateHeader)) + kStateWindow; }
inline uint8_t* statePayload (uint8_t* base) { return base + align64 (sizeof (StateHeader)); }
inline void stateMailboxInit (uint8_t* base, uint32_t generation)
{
    std::memset (base, 0, align64 (sizeof (StateHeader)));
    auto* h = reinterpret_cast<StateHeader*> (base);
    h->magic = kStateMagic; h->version = kStateVersion; h->generation = generation; h->window = kStateWindow;
}

enum class StateResult { Ok, Refused, TooLarge, Timeout, Dead, Aborted, Fault, Closed, NoMemory };
inline const char* stateResultName (StateResult r)
{
    switch (r)
    {
        case StateResult::Ok: return "ok";
        case StateResult::Refused: return "refused";
        case StateResult::TooLarge: return "too-large";
        case StateResult::Timeout: return "timeout";
        case StateResult::Dead: return "not-running";
        case StateResult::Aborted: return "not-running";
        case StateResult::Fault: return "fault";
        case StateResult::Closed: return "timeout";
        case StateResult::NoMemory: return "too-large";
    }
    return "fault";
}

// Service side. `post(ctx)` signals req; `wait(ctx, ms)` waits for rep: 0 replied, 1 timeout, 2 host died, 3 aborted.
// After a timeout, death, abort or fault the mailbox is closed for this host instance (a late reply can never be
// confused with a later request); the next host start attaches a fresh mailbox.
class StateClient
{
public:
    using Post = void (*) (void*);
    using Wait = int (*) (void*, uint32_t);

    void attach (uint8_t* mailbox, Post p, Wait w, void* c) { base = mailbox; post = p; wait = w; ctx = c; closed = mailbox == nullptr; }
    void detach() { base = nullptr; closed = true; }
    bool isClosed() const { return closed; }
    uint32_t faults = 0, timeouts = 0;

    // Reads the plugin's state: getBegin answers the total (checked against the cap here), then `alloc(total)` must return
    // a buffer of `total` bytes (or nullptr: NoMemory), then the chunks are copied into it.
    template <typename Alloc>
    StateResult get (Alloc&& alloc, uint32_t beginTimeoutMs = 10000)
    {
        Rep r;
        StateResult s = round (kOpGetBegin, 0, 0, 0, beginTimeoutMs, r);
        if (s != StateResult::Ok) return s;
        if (r.status == kStTooLarge) return r.bytes == 0 ? StateResult::TooLarge : fault();
        if (r.status == kStRefused) return r.bytes == 0 ? StateResult::Refused : fault();
        if (r.bytes != 0 || r.total > kStateCap) return fault();
        uint8_t* dst = alloc (r.total);
        if (! dst && r.total > 0) return StateResult::NoMemory;
        const uint32_t total = r.total;
        for (uint32_t off = 0; off < total;)
        {
            const uint32_t want = std::min (kStateWindow, total - off);
            s = round (kOpGetChunk, off, 0, total, 2000, r);
            if (s != StateResult::Ok) return s;
            if (r.status != kStOk || r.bytes != want || r.total != total) return fault();
            std::memcpy (dst + off, statePayload (base), want); // opaque bytes; the CRC is computed on this copy
            off += want;
        }
        return StateResult::Ok;
    }

    // Hands `n` bytes to the plugin (setStateInformation). The commit's timeout grows with the size.
    StateResult set (const uint8_t* data, uint32_t n)
    {
        if (n > kStateCap) return StateResult::TooLarge;
        Rep r;
        StateResult s = round (kOpSetBegin, 0, 0, n, 2000, r);
        if (s != StateResult::Ok) return s;
        if (r.status == kStRefused || r.status == kStTooLarge) return r.bytes == 0 ? StateResult::Refused : fault();
        if (r.bytes != 0) return fault();
        for (uint32_t off = 0; off < n;)
        {
            const uint32_t len = std::min (kStateWindow, n - off);
            std::memcpy (statePayload (base), data + off, len);
            s = round (kOpSetChunk, off, len, n, 2000, r);
            if (s != StateResult::Ok) return s;
            if (r.status == kStRefused) return r.bytes == 0 ? StateResult::Refused : fault();
            if (r.status != kStOk || r.bytes != 0) return fault();
            off += len;
        }
        s = round (kOpSetCommit, 0, 0, n, 5000 + (n >> 20) * 1000, r);
        if (s != StateResult::Ok) return s;
        if (r.bytes != 0) return fault();
        return r.status == kStOk ? StateResult::Ok : StateResult::Refused;
    }

private:
    struct Rep { uint32_t status = 0, bytes = 0, total = 0; };
    uint8_t* base = nullptr;
    Post post = nullptr;
    Wait wait = nullptr;
    void* ctx = nullptr;
    uint32_t seq = 0;
    bool closed = true;

    StateHeader* h() const { return reinterpret_cast<StateHeader*> (base); }
    StateResult fault() { ++faults; closed = true; return StateResult::Fault; }

    StateResult round (uint32_t op, uint32_t offset, uint32_t bytes, uint32_t total, uint32_t timeoutMs, Rep& out)
    {
        if (closed || ! base) return StateResult::Closed;
        auto* hd = h();
        seq = seq + 1 == 0 ? 1 : seq + 1;
        hd->op = op; hd->reqOffset = offset; hd->reqBytes = bytes; hd->reqTotal = total;
        hd->reqSeq.store (seq, std::memory_order_release);
        post (ctx);
        const int w = wait (ctx, timeoutMs);
        if (w != 0)
        {
            closed = true;
            if (w == 1) { ++timeouts; return StateResult::Timeout; }
            return w == 2 ? StateResult::Dead : StateResult::Aborted;
        }
        // Host-writable fields: read once each, validated by the caller; the sequence must be exactly ours.
        const uint32_t got = hd->repSeq.load (std::memory_order_acquire);
        out.status = hd->status; out.bytes = hd->repBytes; out.total = hd->repTotal;
        if (got != seq || out.status < kStOk || out.status > kStTooLarge || out.bytes > kStateWindow) return fault();
        return StateResult::Ok;
    }
};

// Host side. serve() handles the newest request if there is one (call it after req was signalled). `getFn(std::vector&)`
// fills the plugin's state and returns kStOk, kStRefused or kStTooLarge (over the cap: nothing copied, never truncated); `setFn(const uint8_t*, size_t)` applies it (false = not a state
// this plugin can read, nothing was applied). The service's fields are read once; offsets/sizes are checked before use.
class StateServer
{
public:
    StateServer (uint8_t* mailbox, uint32_t generation) : base (mailbox), gen (generation) {}

    template <typename GetFn, typename SetFn>
    bool serve (GetFn&& getFn, SetFn&& setFn)
    {
        auto* hd = reinterpret_cast<StateHeader*> (base);
        const uint32_t s = hd->reqSeq.load (std::memory_order_acquire);
        if (s == 0 || s == lastSeq) return false;
        lastSeq = s;
        const uint32_t op = hd->op, off = hd->reqOffset, bytes = hd->reqBytes, total = hd->reqTotal;
        if (hd->magic != kStateMagic || hd->version != kStateVersion || hd->generation != gen) return false; // not ours: no reply
        uint32_t status = kStOk, repBytes = 0, repTotal = 0;
        switch (op)
        {
            case kOpGetBegin:
            {
                getBuf.clear();
                const uint32_t g = getFn (getBuf);
                if (g == kStRefused) { getBuf.clear(); status = kStRefused; }
                else if (g == kStTooLarge || getBuf.size() > kStateCap) { getBuf.clear(); getBuf.shrink_to_fit(); status = kStTooLarge; }
                else repTotal = (uint32_t) getBuf.size();
                break;
            }
            case kOpGetChunk:
                if (total != getBuf.size() || off >= getBuf.size()) { status = kStRefused; break; }
                repBytes = std::min<uint32_t> (kStateWindow, (uint32_t) getBuf.size() - off);
                std::memcpy (statePayload (base), getBuf.data() + off, repBytes);
                repTotal = total;
                break;
            case kOpSetBegin:
                setBuf.clear(); received = 0; setTotal = 0;
                if (total > kStateCap) { status = kStTooLarge; break; }
                setBuf.resize (total); setTotal = total;
                break;
            case kOpSetChunk:
                if (off != received || bytes == 0 || bytes > kStateWindow || total != setTotal || (uint64_t) off + bytes > setTotal) { status = kStRefused; break; }
                std::memcpy (setBuf.data() + off, statePayload (base), bytes);
                received += bytes;
                break;
            case kOpSetCommit:
                if (total != setTotal || received != setTotal) { status = kStRefused; }
                else status = setFn (setBuf.data(), setBuf.size()) ? kStOk : kStRefused;
                setBuf.clear(); setBuf.shrink_to_fit(); received = 0; setTotal = 0;
                break;
            default: status = kStRefused; break;
        }
        hd->status = status; hd->repBytes = repBytes; hd->repTotal = repTotal;
        hd->repSeq.store (s, std::memory_order_release);
        return true;
    }

private:
    uint8_t* base;
    uint32_t gen, lastSeq = 0, received = 0, setTotal = 0;
    std::vector<uint8_t> getBuf, setBuf;
};
} // namespace mmph
