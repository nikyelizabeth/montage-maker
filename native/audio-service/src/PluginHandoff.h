// DAW-E3 audio exchange between mm-audio-service and the plugin-host child (docs/spec/2026-11-05-plugin-host-design.md
// sections 3, 4, 12). Header only, standard C++17, no JUCE, no OS calls: the shared memory and the wake-up event are
// created by the caller (Win32 in PluginHostSupervisor.h, plain heap memory + a callback in the tests).
//
// Region (one per hosted slot chain, created by the service; the host maps it):
//   Header | ToHost slot x S | FromHost slot x S      (every part 64-byte aligned; S is a power of two, >= 2)
//   ToHost   : stamp (u64, written last with release), frames, midiCount, paramCount, MIDI events [maxMidi],
//              parameter changes [maxParams] (v4, DAW-E7c2), audio [ch][blockFrames]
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
// 2: DAW-E6-2 CPU counters in the header; 3: DAW-E6b `busy` (group host blame); 4: DAW-E7c2 parameter changes per ToHost block
constexpr uint32_t kVersion = 5; // 5: DAW-G2 header `outputs` (multi-output instruments)
constexpr int kMaxChannels = 32;
constexpr int kMaxBlock = 4096;
constexpr int kMaxMidi = 1024;          // per block, design section 12
constexpr int kFade = 32;               // bypass transition, samples
constexpr float kClamp = 8.0f;          // +18 dBFS: anything louder from the host is clamped and counted
// DAW-E7c2 (automation spec section 8): plugin parameter automation is sampled on a 32-sample content grid; at most
// kMaxParamLanes automated parameters per insert, so a block carries at most kMaxParamLanes x (grid starts in the block + the
// value carried in at offset 0) = kMaxParamLanes x (ceil (blockFrames / kParamGrid) + 1).
constexpr int kParamGrid = 32;
constexpr int kMaxParamLanes = 16;

struct MidiEvt { uint32_t offset; uint8_t data[4]; }; // sample offset within the block, up to 3 MIDI bytes + size
// One parameter change: from sample `offset` of the block on, parameter `id` (the plugin's stable VST3 ParamID) is `value` (0..1).
struct ParamEvt { uint32_t id; uint32_t offset; float value; };
static_assert (sizeof (ParamEvt) == 12, "ParamEvt is a shared-memory record");
inline uint32_t maxParamsFor (uint32_t blockFrames) { return (uint32_t) kMaxParamLanes * ((blockFrames + (uint32_t) kParamGrid - 1) / (uint32_t) kParamGrid + 1); }

struct Header
{
    uint32_t magic, version, generation, channels, blockFrames, slots, maxMidi, maxParams; // maxParams: v4 (was reserved)
    std::atomic<uint64_t> heartbeat;    // host increments it once per processed block and while idle
    std::atomic<uint32_t> hostReady;    // host sets 1 after it attached and prepared its plugins
    std::atomic<int32_t> latency;       // host-reported plugin latency in samples (untrusted, clamped by the reader)
    std::atomic<uint32_t> detail;       // host-reported failure detail (untrusted; logs/diagnostics only)
    // DAW-E6-2: host-measured processing time per block in thousandths of the block budget (frames / rate; 1000 = the whole
    // budget). last block, peak since the service last took it (the service exchanges it with 0), moving average (1/16).
    // Untrusted: the reader clamps them.
    std::atomic<uint32_t> cpuLast, cpuPeak, cpuAvg;
    // DAW-E6b (design section 16): the host's processing thread sets 1 around the plugin's processBlock. After a group host
    // died the service blames the unit(s) caught inside a block. Untrusted (diagnostics/blame only).
    std::atomic<uint32_t> busy;
    // DAW-G2 (v5): output buses the instrument really enabled (1 = main only, e.g. it refused the multi-output layout).
    // Untrusted (status only): the reader clamps it to the slot's requested outputs.
    std::atomic<uint32_t> outputs;
    // DAW-G2: output buses the instrument OFFERS (its bus count, whatever is enabled), so the UI can offer "Outputs".
    // Untrusted (status only): the reader clamps it to 1 .. 8.
    std::atomic<uint32_t> outputBuses;
    // MX5d: gain reduction the plugin reports (compressor/limiter/gate), published by the host's message thread (never the audio
    // thread): 0 = the plugin exposes none, else (reduction in 1/100 dB, magnitude) + 1. Zero-initialised, so an older host is
    // "none". Untrusted (status only): the reader clamps it. See encodeGr / decodeGr.
    std::atomic<uint32_t> gainReduction;
};
// MX5d: reduction (dB, any sign: only the magnitude counts) -> header value; non-finite = none (0).
inline uint32_t encodeGr (double db)
{
    if (! (db == db) || db > 1.0e9 || db < -1.0e9) return 0;
    const double m = db < 0 ? -db : db;
    return (uint32_t) (m >= 200.0 ? 20000 : (uint32_t) (m * 100.0 + 0.5)) + 1u;
}
// Header value -> centi-dB magnitude (0 .. 20000), or -1 = none.
inline int decodeGr (uint32_t v) { return v == 0 ? -1 : (int) (v - 1u > 20000u ? 20000u : v - 1u); }
static_assert (sizeof (Header) <= 128, "the header must stay within the first two cache lines (region offsets)");

// DAW-E6-2 (host side): measures one block from construction to destruction and publishes it into the header counters.
// Only the host's processing thread writes cpuLast / cpuAvg; cpuPeak is a lock-free max (the service may reset it to 0).
struct CpuMeter
{
    Header& h;
    double budgetNs;
    std::chrono::steady_clock::time_point t0;
    CpuMeter (Header& hd, int frames, double rate)
        : h (hd), budgetNs (rate > 0.0 ? (double) frames / rate * 1e9 : 0.0), t0 (std::chrono::steady_clock::now()) {}
    ~CpuMeter()
    {
        if (! (budgetNs > 0.0)) return;
        const double ns = (double) std::chrono::duration_cast<std::chrono::nanoseconds> (std::chrono::steady_clock::now() - t0).count();
        const uint32_t x = (uint32_t) std::min (1.0e6, ns / budgetNs * 1000.0 + 0.5);
        h.cpuLast.store (x, std::memory_order_relaxed);
        const uint32_t avg = h.cpuAvg.load (std::memory_order_relaxed);
        h.cpuAvg.store (avg == 0 ? x : (uint32_t) (((uint64_t) avg * 15 + x + 8) / 16), std::memory_order_relaxed);
        uint32_t p = h.cpuPeak.load (std::memory_order_relaxed);
        while (x > p && ! h.cpuPeak.compare_exchange_weak (p, x, std::memory_order_relaxed)) {}
    }
};

struct SlotStamp { std::atomic<uint64_t> stamp; uint32_t frames; uint32_t midiCount; uint32_t paramCount; };

static_assert (std::atomic<uint64_t>::is_always_lock_free, "64-bit atomics must be lock free (address-free in shared memory)");

inline size_t align64 (size_t v) { return (v + 63) & ~(size_t) 63; }

struct RegionLayout
{
    uint32_t channels = 2, blockFrames = 512, slots = 4, maxMidi = 0, generation = 1;
    uint32_t maxParams = 0; // derived from blockFrames in compute() (never negotiated, never read from host-writable memory)
    size_t toHostStride = 0, fromHostStride = 0, toHostOff = 0, fromHostOff = 0, midiOff = 0, paramOff = 0, audioOff = 0, total = 0;

    // Validates the negotiated values and computes offsets. Returns false for anything out of range.
    bool compute()
    {
        if (channels < 1 || channels > (uint32_t) kMaxChannels) return false;
        if (blockFrames < 16 || blockFrames > (uint32_t) kMaxBlock) return false;
        if (slots < 2 || slots > 16 || (slots & (slots - 1)) != 0) return false;
        if (maxMidi > (uint32_t) kMaxMidi) return false;
        maxParams = maxParamsFor (blockFrames);
        const size_t audio = sizeof (float) * channels * blockFrames;
        midiOff = align64 (sizeof (SlotStamp));
        paramOff = align64 (midiOff + sizeof (MidiEvt) * maxMidi);
        audioOff = align64 (paramOff + sizeof (ParamEvt) * maxParams);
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
    ParamEvt* paramsOf (uint8_t* toHostSlot) const { return reinterpret_cast<ParamEvt*> (toHostSlot + lay.paramOff); }
    float* toHostAudio (uint8_t* slot, uint32_t ch) const { return reinterpret_cast<float*> (slot + lay.audioOff) + (size_t) ch * lay.blockFrames; }
    float* fromHostAudio (uint8_t* slot, uint32_t ch) const { return reinterpret_cast<float*> (slot + align64 (sizeof (SlotStamp))) + (size_t) ch * lay.blockFrames; }

    // Service side, before the host starts: writes the header and clears every stamp.
    void initialise()
    {
        std::memset (base, 0, lay.total);
        auto* h = header();
        h->magic = kMagic; h->version = kVersion; h->generation = lay.generation;
        h->channels = lay.channels; h->blockFrames = lay.blockFrames; h->slots = lay.slots; h->maxMidi = lay.maxMidi;
        h->maxParams = lay.maxParams;
        h->heartbeat.store (0); h->hostReady.store (0); h->latency.store (0); h->detail.store (0);
    }

    // Host side: the mapped header must match the values the host was started with (its command line).
    bool matches() const
    {
        const auto* h = header();
        return h->magic == kMagic && h->version == kVersion && h->generation == lay.generation && h->channels == lay.channels
            && h->blockFrames == lay.blockFrames && h->slots == lay.slots && h->maxMidi == lay.maxMidi && h->maxParams == lay.maxParams;
    }
};

// Stamp value for block `seq` of region generation `gen`: a stale host from an older generation can never produce a
// stamp the current client accepts, even if it somehow wrote into the new region.
inline uint64_t stampFor (uint32_t gen, uint64_t seq) { return ((uint64_t) gen << 40) | ((seq + 1) & 0xFFFFFFFFFFull); }

// ---- service side: audio thread ------------------------------------------------------------------------------------------
struct ClientCounters
{
    std::atomic<uint64_t> blocks { 0 }, hostLate { 0 }, sanitised { 0 }, fades { 0 }, midiDropped { 0 }, oddBlocks { 0 };
    std::atomic<uint64_t> paramDropped { 0 }; // DAW-E7c2: parameter changes over the block's cap (or a 17th id per block)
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
        curveA.reset (new float[(size_t) kMaxBlock]());
        curveB.reset (new float[(size_t) kMaxBlock]());
        curvePrev = curveA.get(); curveCur = curveB.get(); prevCurve = curCurve = false;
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
    // `mixCurve` (DAW-E7c): the automated dry/wet of each sample of THIS block (a negative entry = use `mix`), or nullptr. It is
    // kept with the block and applied when that block's wet output comes back (next call), so it follows the content exactly.
    // `params` (DAW-E7c2): this block's parameter changes, offsets ascending and < n; written beside the block, capped at the
    // region's maxParams (excess dropped and counted). The host applies them to this block, so they follow the content exactly.
    void process (float* const* io, int n, const MidiEvt* midi = nullptr, int midiCount = 0, const float* mixCurve = nullptr,
                  const ParamEvt* params = nullptr, int paramCount = 0)
    {
        if (n <= 0 || ! dly) return;
        counters.blocks.fetch_add (1, std::memory_order_relaxed);
        if (n > kMaxBlock) { counters.oddBlocks.fetch_add (1, std::memory_order_relaxed); return; } // never produced by the engine
        std::swap (curvePrev, curveCur); // curvePrev = the curve of block seq-1 (mixed below), curveCur = this block's
        prevCurve = curCurve;
        curCurve = mixCurve != nullptr && curveCur != nullptr;
        if (curCurve) std::memcpy (curveCur, mixCurve, sizeof (float) * (size_t) n);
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
            st->paramCount = writeParams (*v, s, params, paramCount, n);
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
        const bool wetOn = haveWet && ! forceBypass.load (std::memory_order_relaxed) && ! userBypass.load (std::memory_order_relaxed);
        const float target = wetOn ? m : 0.0f;
        if (target != lastTarget) counters.fades.fetch_add (1, std::memory_order_relaxed);
        lastTarget = target;
        if (! haveWet)
        {
            for (uint32_t c = 0; c < nch; ++c) std::memcpy (io[c], dryOf (c), sizeof (float) * (size_t) n);
            wet = 0.0f;
            return;
        }
        float g = wet;
        const float* pc = wetOn && prevCurve ? curvePrev : nullptr; // bypassed: target 0, the curve does not matter
        for (int i = 0; i < n; ++i)
        {
            float t = target;
            if (pc != nullptr) { const float c = pc[i]; t = c >= 0.0f ? (c <= 1.0f ? c : 1.0f) : m; } // DAW-E7c automated dry/wet
            if (g != t) g = t > g ? std::fmin (t, g + 1.0f / kFade) : std::fmax (t, g - 1.0f / kFade);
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
    bool processLockstep (float* const* io, int n, WaitFn&& waitStep, int maxSteps, const MidiEvt* midi = nullptr, int midiCount = 0,
                          const ParamEvt* params = nullptr, int paramCount = 0)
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
        st->paramCount = writeParams (*v, s, params, paramCount, n);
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
    uint32_t channelCount() const { return nch; } // DAW-G2: an instrument slot carries 2 channels per active output bus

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
    std::unique_ptr<float[]> curveA, curveB; // DAW-E7c dry/wet curves of the current and the previous block (kMaxBlock each)
    float* curvePrev = nullptr;
    float* curveCur = nullptr;
    bool prevCurve = false, curCurve = false;
    float* dryOf (uint32_t c) { return dryBuf.get() + (size_t) c * kMaxBlock; }
    float* wetOf (uint32_t c) { return wetBuf.get() + (size_t) c * kMaxBlock; }

    // DAW-E7c2: copies the block's parameter changes into ToHost slot `s` (offsets clamped below n). Returns the count written.
    uint32_t writeParams (const RegionView& v, uint8_t* s, const ParamEvt* pe, int count, int n)
    {
        if (pe == nullptr || count <= 0) return 0;
        const uint32_t cap = v.lay.maxParams;
        const uint32_t pc = (uint32_t) count > cap ? cap : (uint32_t) count;
        if ((uint32_t) count > cap) counters.paramDropped.fetch_add ((uint64_t) count - cap, std::memory_order_relaxed);
        ParamEvt* dst = v.paramsOf (s);
        for (uint32_t i = 0; i < pc; ++i) { dst[i] = pe[i]; if (dst[i].offset >= (uint32_t) n) dst[i].offset = (uint32_t) n - 1; }
        return pc;
    }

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
        accMix.reset (new float[(size_t) frames]());
        accHasCurve = false;
        maxParams = maxParamsFor (frames);
        accParams.reset (new ParamEvt[(size_t) maxParams]());
        accParamCount = 0;
        ptCount = 0;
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

    // Audio thread: `io` holds `nch` channel pointers of `n` frames (any n), processed in place. `mixc` (DAW-E7c): the automated
    // dry/wet of each input sample, or nullptr (the client's `mix`). The values travel with their samples through the adapter
    // block and the handoff, so the dry/wet always applies to the audio it was evaluated for (live and lockstep alike).
    // `params` (DAW-E7c2): parameter changes of this segment (offsets ascending, < n; spec section 8.2). They are moved into the
    // adapter block of their sample and handed over with it (deduped, carried into the next block; see addParam / nextParamBlock).
    void process (float* const* io, int n, const float* mixc = nullptr, const ParamEvt* params = nullptr, int paramCount = 0)
    {
        if (client == nullptr || ! acc) return;
        if (params == nullptr) paramCount = 0;
        if (lockstep) { processLockstep (io, n, mixc, params, paramCount); return; }
        int done = 0, pi = 0;
        while (done < n)
        {
            const int run = (int) std::min<uint32_t> ((uint32_t) (n - done), frames - pos);
            for (; pi < paramCount && params[pi].offset < (uint32_t) (done + run); ++pi)
                addParam (params[pi].id, pos + (params[pi].offset > (uint32_t) done ? params[pi].offset - (uint32_t) done : 0u), params[pi].value);
            for (uint32_t c = 0; c < nch; ++c)
            {
                float* a = acc.get() + (size_t) c * frames + pos;
                float* o = out.get() + (size_t) c * frames + pos;
                float* x = io[c] + done;
                for (int i = 0; i < run; ++i) { const float v = x[i]; x[i] = o[i]; a[i] = v; }
            }
            float* am = accMix.get() + pos;
            if (mixc != nullptr) { std::memcpy (am, mixc + done, sizeof (float) * (size_t) run); accHasCurve = true; }
            else for (int i = 0; i < run; ++i) am[i] = -1.0f; // -1 = the client's own mix
            done += run;
            pos += (uint32_t) run;
            if (pos == frames)
            {
                float* ch[kMaxChannels];
                for (uint32_t c = 0; c < nch; ++c) ch[c] = acc.get() + (size_t) c * frames;
                client->process (ch, (int) frames, nullptr, 0, accHasCurve ? accMix.get() : nullptr, accParams.get(), (int) accParamCount);
                accHasCurve = false;
                nextParamBlock();
                acc.swap (out); // out = the processed block; acc is overwritten by the next input
                pos = 0;
            }
        }
    }

    uint32_t channels() const { return nch; }
    // Tests / diagnostics: the changes queued for the block being accumulated (live) or the last lockstep run.
    const ParamEvt* queuedParams() const { return accParams.get(); }
    uint32_t queuedParamCount() const { return accParamCount; }
    uint32_t latencySamples() const { return lockstep ? 0 : 2 * frames; }

private:
    uint32_t nch = 2, frames = 512, pos = 0;
    std::unique_ptr<float[]> acc, out;
    std::unique_ptr<float[]> accMix; // DAW-E7c: dry/wet per sample of the block being accumulated (-1 = the client's mix)
    bool accHasCurve = false;
    bool lockstep = false;
    int64_t deadline = 2000;
    std::atomic<bool> failedFlag { false };

    // DAW-E7c2 parameter changes of the block being built (spec 8.2 + review 8.6). `pt`: the ids seen in this block, the value
    // last queued for each and where (so a re-statement at the same offset replaces it in place and an equal value is dropped).
    // `fresh` = the engine sent this id during the block; only fresh ids are carried into the next block at offset 0.
    struct ParamTrack { uint32_t id; float value; uint32_t lastOffset; uint32_t index; bool used; bool fresh; };
    std::unique_ptr<ParamEvt[]> accParams;
    uint32_t maxParams = 0, accParamCount = 0;
    ParamTrack pt[kMaxParamLanes] {};
    int ptCount = 0;

    void addParam (uint32_t id, uint32_t offset, float value)
    {
        int k = 0;
        while (k < ptCount && pt[k].id != id) ++k;
        if (k == ptCount)
        {
            if (ptCount == kMaxParamLanes) { client->counters.paramDropped.fetch_add (1, std::memory_order_relaxed); return; }
            pt[ptCount++] = { id, 0.0f, 0, 0, false, false };
        }
        ParamTrack& t = pt[k];
        t.fresh = true;
        if (t.used && t.value == value) return; // the value already holds from an earlier entry of this block
        if (t.used && t.lastOffset == offset) { accParams[t.index].value = value; t.value = value; return; }
        if (accParamCount == maxParams) { client->counters.paramDropped.fetch_add (1, std::memory_order_relaxed); return; }
        accParams[accParamCount] = { id, offset, value };
        t.index = accParamCount++;
        t.value = value; t.lastOffset = offset; t.used = true;
    }

    // Starts the next block: ids the engine sent during the finished block are re-stated at offset 0 with their last value (each
    // block is self-contained: a block the host skipped never leaves a stale value); ids it did not send are forgotten.
    void nextParamBlock()
    {
        accParamCount = 0;
        int w = 0;
        for (int k = 0; k < ptCount; ++k)
        {
            if (! pt[k].fresh) continue;
            ParamTrack t = pt[k];
            accParams[accParamCount] = { t.id, 0, t.value };
            pt[w++] = { t.id, t.value, 0, accParamCount++, true, false };
        }
        ptCount = w;
    }

    void processLockstep (float* const* io, int n, const float* mixc, const ParamEvt* params, int paramCount)
    {
        if (failedFlag.load (std::memory_order_relaxed)) return; // dry; the render job fails on failed()
        const bool bypassed = client->userBypass.load (std::memory_order_relaxed) || client->forceBypass.load (std::memory_order_relaxed);
        if (bypassed) return;
        float m = client->mix.load (std::memory_order_relaxed);
        m = m >= 0.0f && m <= 1.0f ? m : (m > 1.0f ? 1.0f : 0.0f);
        int done = 0, pi = 0;
        while (done < n)
        {
            const int run = (int) std::min<uint32_t> ((uint32_t) (n - done), frames);
            // DAW-E7c2: each run is one host block; its changes are rebased to the run, earlier values carried to offset 0.
            nextParamBlock();
            for (; pi < paramCount && params[pi].offset < (uint32_t) (done + run); ++pi)
                addParam (params[pi].id, params[pi].offset > (uint32_t) done ? params[pi].offset - (uint32_t) done : 0u, params[pi].value);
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
            }, 1 << 30, nullptr, 0, accParams.get(), (int) accParamCount);
            if (! ok) { failedFlag.store (true, std::memory_order_release); return; }
            for (uint32_t c = 0; c < nch; ++c)
            {
                const float* w = acc.get() + (size_t) c * frames;
                const float* d = out.get() + (size_t) c * frames;
                float* x = io[c] + done;
                if (mixc == nullptr)
                    for (int i = 0; i < run; ++i) x[i] = m == 1.0f ? w[i] : d[i] + (w[i] - d[i]) * m;
                else // DAW-E7c: the automated dry/wet of each sample (same formula)
                    for (int i = 0; i < run; ++i)
                    {
                        const float c0 = mixc[done + i];
                        const float mi = c0 >= 0.0f ? (c0 <= 1.0f ? c0 : 1.0f) : m;
                        x[i] = mi == 1.0f ? w[i] : d[i] + (w[i] - d[i]) * mi;
                    }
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
    explicit HandoffServer (const RegionView& v)
        : view (v), params (new ParamEvt[(size_t) std::max<uint32_t> (1, v.lay.maxParams)]()) {}

    // DAW-E7c2: parameter changes the host refused (offset out of range or going backwards, value not finite in 0..1).
    uint64_t paramsRejected = 0;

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
            // DAW-E7c2: a 7-argument proc also gets the block's parameter changes. The service-written count and entries are read
            // ONCE into host memory and validated there (offset < n and ascending, value finite in 0..1); the rest is skipped.
            if constexpr (std::is_invocable_v<Proc&, float* const*, int, int, const MidiEvt*, int, const ParamEvt*, int>)
            {
                const uint32_t pc0 = st->paramCount;
                const uint32_t pc = pc0 > view.lay.maxParams ? view.lay.maxParams : pc0;
                std::memcpy (params.get(), view.paramsOf (s), sizeof (ParamEvt) * pc);
                uint32_t kept = 0, last = 0;
                for (uint32_t i = 0; i < pc; ++i)
                {
                    const ParamEvt e = params[i];
                    if (e.offset >= n || e.offset < last || ! (e.value >= 0.0f && e.value <= 1.0f)) { ++paramsRejected; continue; }
                    last = e.offset;
                    params[kept++] = e;
                }
                paramsRejected += pc0 - pc;
                proc (chans, (int) view.lay.channels, (int) n, view.midiOf (s), (int) mc, (const ParamEvt*) params.get(), (int) kept);
            }
            else proc (chans, (int) view.lay.channels, (int) n, view.midiOf (s), (int) mc);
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
    std::unique_ptr<ParamEvt[]> params; // host copy of the block's parameter changes (maxParams)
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

// kOpParamsBegin: like kOpGetBegin, but the blob is the plugin's parameter list (u32 count, then per entry u32 id, u16 name
// bytes, UTF-8 name), at most kParamsCap bytes. Its chunks are read with kOpGetChunk. Main parses and bounds it; the service
// only moves the bytes.
enum StateOp : uint32_t { kOpGetBegin = 1, kOpGetChunk = 2, kOpSetBegin = 3, kOpSetChunk = 4, kOpSetCommit = 5, kOpParamsBegin = 6 };
constexpr uint32_t kParamsCap = 1024u * 1024u;             // = PLUGIN_PARAMS_CAP (src/main/pluginParams.ts)
constexpr uint32_t kParamsMax = 4096u;                     // entries the host lists
constexpr uint32_t kParamNameBytes = 256u;                 // UTF-8 bytes per name the host sends (cut at a code point)
enum StateStatus : uint32_t { kStOk = 1, kStRefused = 2, kStTooLarge = 3 };

struct StateHeader
{
    uint32_t magic, version, generation, window;                  // service, written once before the host starts
    std::atomic<uint32_t> reqSeq; uint32_t op, reqOffset, reqBytes, reqTotal; // service; reqSeq published last (release)
    std::atomic<uint32_t> repSeq; uint32_t status, repBytes, repTotal;          // host; repSeq published last (release)
};
// ---- DAW-E5a: plugin editor control channel (design section 15) ----------------------------------------------------------
// A fixed block after the state window in the same section (same generation, no extra handles). Two seqlock records:
//   EditorCommand (service writes): the editor's whole DESIRED state {mode, bounds, title, activate}. Every command
//     (editorShow / editorMove / editorHide / editorClose) rewrites the whole record, so the host may skip intermediate
//     commands and still converge on the newest one. `op` names the command that wrote it (diagnostics, refusals).
//   EditorReport (host writes, UNTRUSTED): what the host did {ackSeq, ackStatus, state, reason, bounds, flags, refused}.
// Seqlock: the writer makes seq odd, writes the fields, then publishes seq + 1 (even) with release ordering; a reader copies
// the fields between two equal even reads and otherwise tries again on its next poll. The host polls on its message loop
// (<= 20 ms; the service also signals the state request event to wake it); the service polls on its slot tick.
// Bounds are PHYSICAL screen pixels of the editor's outer window (the host is per-monitor DPI v2 aware; main converts
// Electron DIP <-> physical with screen.dipToScreenRect / screenToDipRect before sending / after receiving).
constexpr uint32_t kEditorMagic = 0x44454D4Du;   // "MMED"
constexpr uint32_t kEditorVersion = 1;
constexpr uint32_t kEditorTitleMax = 120;        // UTF-16 code units (titles are cut by main to 120 characters)
constexpr int32_t kEditorCoordMax = 100000;      // |x|, |y| in physical pixels
constexpr int32_t kEditorSizeMax = 16384;        // w, h in physical pixels (0 = the editor's own size)

enum EditorOp : uint32_t { kEdShow = 1, kEdMove = 2, kEdHide = 3, kEdClose = 4 };
enum EditorMode : uint32_t { kModeShown = 1, kModeHidden = 2, kModeClosed = 3 };
enum EditorAck : uint32_t { kAckApplied = 1, kAckRefused = 2, kAckUnavailable = 3 };
// Report state: 0 = no editor yet, then shown / hidden (parked) / closed / unavailable.
enum EditorState : uint32_t { kEdStateNone = 0, kEdStateShown = 1, kEdStateHidden = 2, kEdStateClosed = 3, kEdStateUnavailable = 4 };
// Reasons: closed -> 1 command, 2 user (window's close button); unavailable -> 1 no-editor, 2 create-failed.
enum EditorReason : uint32_t { kEdReasonNone = 0, kEdReasonCommand = 1, kEdReasonUser = 2, kEdReasonNoEditor = 1, kEdReasonCreateFailed = 2 };
constexpr uint32_t kEdFlagResizable = 1u;

struct EditorRect { int32_t x = 0, y = 0, w = 0, h = 0; };

struct EditorCommand
{
    std::atomic<uint32_t> seq;                 // even = stable; command number = seq / 2
    uint32_t op, mode, activate;
    int32_t x, y, w, h;
    uint32_t titleLen;
    uint16_t title[kEditorTitleMax];
};
struct EditorReport
{
    std::atomic<uint32_t> seq;
    uint32_t ackSeq, ackStatus, state, reason, flags, refused;
    int32_t x, y, w, h;
};
struct EditorMailbox
{
    uint32_t magic, version, generation, reserved; // service, written once before the host starts
    EditorCommand cmd;
    alignas (64) EditorReport rep;
};

inline size_t stateMailboxBytes() { return align64 (sizeof (StateHeader)) + kStateWindow + align64 (sizeof (EditorMailbox)); }
inline uint8_t* statePayload (uint8_t* base) { return base + align64 (sizeof (StateHeader)); }
inline EditorMailbox* editorMailbox (uint8_t* base) { return reinterpret_cast<EditorMailbox*> (base + align64 (sizeof (StateHeader)) + kStateWindow); }
inline void stateMailboxInit (uint8_t* base, uint32_t generation)
{
    std::memset (base, 0, align64 (sizeof (StateHeader)));
    auto* h = reinterpret_cast<StateHeader*> (base);
    h->magic = kStateMagic; h->version = kStateVersion; h->generation = generation; h->window = kStateWindow;
    auto* e = editorMailbox (base);
    std::memset (static_cast<void*> (e), 0, sizeof (EditorMailbox));
    e->magic = kEditorMagic; e->version = kEditorVersion; e->generation = generation;
}

// What a command carries once validated (both sides use the same rules; the host re-checks everything it reads).
struct EditorDesired
{
    uint32_t op = 0, mode = 0, activate = 0;
    EditorRect r;
    uint32_t titleLen = 0;
    uint16_t title[kEditorTitleMax] = {};
};
inline bool editorTitleChar (uint16_t c)
{
    if (c < 0x20 || (c >= 0x7F && c <= 0x9F)) return false;                    // control
    if ((c >= 0x202A && c <= 0x202E) || (c >= 0x2066 && c <= 0x2069)) return false; // bidi embedding / isolate
    if (c == 0x200E || c == 0x200F || c == 0x061C) return false;                 // bidi marks
    return true;
}
inline bool editorDesiredValid (const EditorDesired& d)
{
    if (d.op < kEdShow || d.op > kEdClose || d.mode < kModeShown || d.mode > kModeClosed || d.activate > 1) return false;
    if (d.r.x < -kEditorCoordMax || d.r.x > kEditorCoordMax || d.r.y < -kEditorCoordMax || d.r.y > kEditorCoordMax) return false;
    if (d.r.w < 0 || d.r.w > kEditorSizeMax || d.r.h < 0 || d.r.h > kEditorSizeMax) return false;
    return d.titleLen <= kEditorTitleMax; // title characters are filtered by whoever uses them (editorTitleChar)
}

// Service side. One writer thread per slot. publish() refuses invalid input (nothing written); read() validates the
// host's report (false = torn, try later; `fault` set = the report broke the protocol: the caller kills the host).
class EditorClient
{
public:
    void attach (uint8_t* mailbox) { base = mailbox; }
    void detach() { base = nullptr; }
    bool attached() const { return base != nullptr; }

    // Returns the command number written (0 = refused or no mailbox).
    uint32_t publish (const EditorDesired& d)
    {
        if (! base || ! editorDesiredValid (d)) return 0;
        auto& c = editorMailbox (base)->cmd;
        const uint32_t s = c.seq.load (std::memory_order_relaxed);
        c.seq.store (s + 1, std::memory_order_relaxed);
        std::atomic_thread_fence (std::memory_order_release);
        c.op = d.op; c.mode = d.mode; c.activate = d.activate;
        c.x = d.r.x; c.y = d.r.y; c.w = d.r.w; c.h = d.r.h;
        uint32_t n = 0; // control and bidi characters dropped here too (main already did; the host does again)
        for (uint32_t i = 0; i < d.titleLen; ++i) if (editorTitleChar (d.title[i])) c.title[n++] = d.title[i];
        c.titleLen = n;
        c.seq.store (s + 2, std::memory_order_release);
        return (s + 2) / 2;
    }
    // Test hook: writes raw fields without validation (proves the host refuses a malformed command).
    uint32_t publishRaw (uint32_t op, uint32_t mode, int32_t x, int32_t y, int32_t w, int32_t h, uint32_t titleLen)
    {
        if (! base) return 0;
        auto& c = editorMailbox (base)->cmd;
        const uint32_t s = c.seq.load (std::memory_order_relaxed);
        c.seq.store (s + 1, std::memory_order_relaxed);
        std::atomic_thread_fence (std::memory_order_release);
        c.op = op; c.mode = mode; c.activate = 0; c.x = x; c.y = y; c.w = w; c.h = h; c.titleLen = titleLen;
        c.seq.store (s + 2, std::memory_order_release);
        return (s + 2) / 2;
    }

    struct Report { uint32_t ackSeq = 0, ackStatus = 0, state = 0, reason = 0, flags = 0, refused = 0; EditorRect r; };
    bool read (Report& out, bool& fault) const
    {
        fault = false;
        if (! base) return false;
        const auto& e = *editorMailbox (base);
        if (e.magic != kEditorMagic || e.version != kEditorVersion) { fault = true; return false; }
        const uint32_t s1 = e.rep.seq.load (std::memory_order_acquire);
        if (s1 & 1u) return false;
        Report r;
        r.ackSeq = e.rep.ackSeq; r.ackStatus = e.rep.ackStatus; r.state = e.rep.state; r.reason = e.rep.reason;
        r.flags = e.rep.flags; r.refused = e.rep.refused;
        r.r.x = e.rep.x; r.r.y = e.rep.y; r.r.w = e.rep.w; r.r.h = e.rep.h;
        std::atomic_thread_fence (std::memory_order_acquire);
        if (e.rep.seq.load (std::memory_order_relaxed) != s1) return false;
        const uint32_t cmdNo = editorMailbox (base)->cmd.seq.load (std::memory_order_relaxed) / 2;
        if (r.ackSeq > cmdNo || r.ackStatus > kAckUnavailable || r.state > kEdStateUnavailable || r.reason > 2 || r.flags > kEdFlagResizable
            || r.r.x < -kEditorCoordMax || r.r.x > kEditorCoordMax || r.r.y < -kEditorCoordMax || r.r.y > kEditorCoordMax
            || r.r.w < 0 || r.r.w > kEditorSizeMax || r.r.h < 0 || r.r.h > kEditorSizeMax) { fault = true; return false; }
        out = r;
        return true;
    }

private:
    uint8_t* base = nullptr;
};

// Host side (message thread only). take() returns true once per new command number; `valid` says whether its fields
// passed editorDesiredValid (a refused command is acknowledged with kAckRefused and changes nothing).
class EditorServer
{
public:
    EditorServer (uint8_t* mailbox, uint32_t generation) : base (mailbox), gen (generation) {}

    bool take (EditorDesired& d, uint32_t& cmdNo, bool& valid)
    {
        auto& e = *editorMailbox (base);
        if (e.magic != kEditorMagic || e.version != kEditorVersion || e.generation != gen) return false;
        const uint32_t s1 = e.cmd.seq.load (std::memory_order_acquire);
        if ((s1 & 1u) || s1 / 2 == lastCmd) return false;
        EditorDesired t;
        t.op = e.cmd.op; t.mode = e.cmd.mode; t.activate = e.cmd.activate;
        t.r.x = e.cmd.x; t.r.y = e.cmd.y; t.r.w = e.cmd.w; t.r.h = e.cmd.h;
        t.titleLen = e.cmd.titleLen;
        if (t.titleLen <= kEditorTitleMax) std::memcpy (t.title, e.cmd.title, sizeof (uint16_t) * t.titleLen);
        std::atomic_thread_fence (std::memory_order_acquire);
        if (e.cmd.seq.load (std::memory_order_relaxed) != s1) return false; // torn: next loop
        lastCmd = s1 / 2;
        cmdNo = lastCmd;
        valid = editorDesiredValid (t);
        if (valid) d = t;
        return true;
    }

    void report (uint32_t ackSeq, uint32_t ackStatus, uint32_t state, uint32_t reason, uint32_t flags, uint32_t refused, const EditorRect& r)
    {
        auto& p = editorMailbox (base)->rep;
        const uint32_t s = p.seq.load (std::memory_order_relaxed);
        p.seq.store (s + 1, std::memory_order_relaxed);
        std::atomic_thread_fence (std::memory_order_release);
        p.ackSeq = ackSeq; p.ackStatus = ackStatus; p.state = state; p.reason = reason; p.flags = flags; p.refused = refused;
        p.x = r.x; p.y = r.y; p.w = r.w; p.h = r.h;
        p.seq.store (s + 2, std::memory_order_release);
    }

private:
    uint8_t* base;
    uint32_t gen, lastCmd = 0;
};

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
    StateResult get (Alloc&& alloc, uint32_t beginTimeoutMs = 10000) { return read (kOpGetBegin, kStateCap, std::forward<Alloc> (alloc), beginTimeoutMs); }
    // The plugin's parameter list (opaque here; at most kParamsCap bytes).
    template <typename Alloc>
    StateResult params (Alloc&& alloc, uint32_t beginTimeoutMs = 5000) { return read (kOpParamsBegin, kParamsCap, std::forward<Alloc> (alloc), beginTimeoutMs); }

    template <typename Alloc>
    StateResult read (uint32_t beginOp, uint32_t cap, Alloc&& alloc, uint32_t beginTimeoutMs)
    {
        Rep r;
        StateResult s = round (beginOp, 0, 0, 0, beginTimeoutMs, r);
        if (s != StateResult::Ok) return s;
        if (r.status == kStTooLarge) return r.bytes == 0 ? StateResult::TooLarge : fault();
        if (r.status == kStRefused) return r.bytes == 0 ? StateResult::Refused : fault();
        if (r.bytes != 0 || r.total > cap) return fault();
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
        return serve (std::forward<GetFn> (getFn), std::forward<SetFn> (setFn), [] (std::vector<uint8_t>&) { return (uint32_t) kStRefused; });
    }
    // `paramsFn(std::vector&)` fills the parameter list (kOpParamsBegin; kStOk / kStRefused; over kParamsCap = too large).
    template <typename GetFn, typename SetFn, typename ParamsFn>
    bool serve (GetFn&& getFn, SetFn&& setFn, ParamsFn&& paramsFn)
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
                getBuf.clear(); paramsRead = false;
                const uint32_t g = getFn (getBuf);
                if (g == kStRefused) { getBuf.clear(); status = kStRefused; }
                else if (g == kStTooLarge || getBuf.size() > kStateCap) { getBuf.clear(); getBuf.shrink_to_fit(); status = kStTooLarge; }
                else repTotal = (uint32_t) getBuf.size();
                break;
            }
            case kOpParamsBegin:
            {
                getBuf.clear(); paramsRead = true;
                const uint32_t g = paramsFn (getBuf);
                if (g != kStOk) { getBuf.clear(); status = kStRefused; }
                else if (getBuf.size() > kParamsCap) { getBuf.clear(); getBuf.shrink_to_fit(); status = kStTooLarge; }
                else repTotal = (uint32_t) getBuf.size();
                break;
            }
            case kOpGetChunk:
                if (total != getBuf.size() || off >= getBuf.size()) { status = kStRefused; break; }
                repBytes = std::min<uint32_t> (kStateWindow, (uint32_t) getBuf.size() - off);
                std::memcpy (statePayload (base), getBuf.data() + off, repBytes);
                repTotal = total;
                if (paramsRead && off + repBytes == total) { getBuf.clear(); getBuf.shrink_to_fit(); } // list read through: not kept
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
    bool paramsRead = false; // getBuf holds the parameter list
    std::vector<uint8_t> getBuf, setBuf;
};

// ---- DAW-E6b: group host control mailbox (design section 16) -------------------------------------------------------------
// One fixed section per group host process (`mm-plugin-host.exe --group <map> <req> <rep>`, the three handles inherited at
// launch). The service writes one request at a time (load / unload a unit) and waits for the reply; the host writes the
// reply, and `busyUnit` / `faultUnit` for blame. Handle values in a load request are values in the HOST's handle table
// (the service duplicated them with minimal access). Every host-written field is untrusted: the service range-checks it.
constexpr uint32_t kGroupMagic = 0x43474D4Du;  // "MMGC"
constexpr uint32_t kGroupVersion = 1;
constexpr uint32_t kGroupMaxUnits = 8;         // plugins per group process (design section 16)
constexpr uint32_t kGroupPathMax = 32767;      // UTF-16 units, as the single-plugin path rule
enum GroupOp : uint32_t { kGrLoad = 1, kGrUnload = 2 };
// Reply status: 1 loaded / unloaded, 2..5 as the single-plugin hostReady codes (load failed, layout refused, bad region,
// bad args), 6 no free unit, 7 unknown unit.
enum GroupStatus : uint32_t { kGrOk = 1, kGrLoadFailed = 2, kGrLayoutRefused = 3, kGrBadRegion = 4, kGrBadArgs = 5, kGrFull = 6, kGrNoUnit = 7 };

struct GroupCtl
{
    uint32_t magic, version, maxUnits, reserved;                 // service, written once before the host starts
    std::atomic<uint32_t> reqSeq;                                // service; published last (release)
    uint32_t op, unit;                                           // unit: service-chosen id 1..0xFFFF (unique per process)
    uint64_t hRegion, hWake, hState, hReq, hRep;                 // handle values in the host process
    uint32_t generation, channels, blockFrames, slots, maxMidi, rate;
    uint32_t kind;                                               // 'e' or 'i'
    uint32_t uidLen; uint16_t uid[64];
    uint32_t pathLen; uint16_t path[kGroupPathMax + 1];
    std::atomic<uint32_t> repSeq;                                // host; published last (release)
    uint32_t status, detail;
    std::atomic<uint32_t> busyUnit;                              // host: unit inside a message-thread plugin call, else 0
    std::atomic<uint32_t> faultUnit;                             // host: unit whose module raised a fatal exception, else 0
    std::atomic<uint32_t> alive;                                 // host: 1 once its message loop runs
};
inline size_t groupCtlBytes() { return align64 (sizeof (GroupCtl)); }
inline void groupCtlInit (uint8_t* base)
{
    std::memset (base, 0, groupCtlBytes());
    auto* g = reinterpret_cast<GroupCtl*> (base);
    g->magic = kGroupMagic; g->version = kGroupVersion; g->maxUnits = kGroupMaxUnits;
}
// Exception codes that end the process (blame), as opposed to first-chance exceptions a plugin handles itself.
inline bool groupFatalCode (uint32_t code)
{
    return code == 0xC0000005u /* access violation */ || code == 0xC00000FDu /* stack overflow */ || code == 0xC000001Du /* illegal instruction */
        || code == 0xC0000096u /* privileged instruction */ || code == 0xC0000094u /* int divide by zero */ || code == 0xC0000409u /* stack buffer overrun */
        || code == 0xC0000006u /* in-page error */ || code == 0xC0000374u /* heap corruption */;
}
} // namespace mmph
