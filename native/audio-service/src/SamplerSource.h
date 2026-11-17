// DAW-D10 checkpoint 3b: native sampler voice + mono source (dormant: no Main/protocol/UI consumer yet).
// Math is the C++ twin of src/shared/music/samplerVoice.ts (the oracle); native is checked against golden vectors
// generated from it (test/sampler_golden.h, regenerated/verified by test/samplerGolden.test.ts).
// Samples live in an existing mmrt::ClipBuf (stereo float32, streamed by the control thread, ready[] page flags).
// Audio thread rules: no allocation, no locks, no I/O. A page that is not ready reads silence and bumps `underruns`.
// Stereo is downmixed to mono ((L+R)/2) because MonoSource is mono; stereo sampler output is deferred.
// A voice can instead read a disk-streamed sample (SampleStream.h): same math, blocks come from the BlockPool, a block that is
// not resident yet reads silence, counts one underrun per missing block and is requested from the reader.
#pragma once
#include "RtEngine.h"
#include "SampleStream.h"

namespace mmsampler
{
constexpr int kMaxVoices = 32;
constexpr double kMaxSeconds = 10.0;
constexpr double kMaxCents = 4800.0;
constexpr int kMaxFadeFrames = 4096;
constexpr int kStealFadeFrames = 64;

struct Params
{
    int note = 60, rootNote = 60;
    double tuneCents = 0, sampleRate = 48000, outputRate = 48000;
    int64_t startOffset = 0;
    double gain = 1, attack = 0, decay = 0, sustain = 1, release = 0;
};

inline double num (double v, double lo, double hi, double def) noexcept
{
    if (std::isnan (v)) return def;
    return std::min (hi, std::max (lo, v));
}

// Same clamping as normalizeSamplerParams (releaseAt/fade are runtime state of the voice).
inline Params normalize (const Params& p) noexcept
{
    Params q;
    q.note = (int) std::floor (num (p.note, 0, 127, 60) + 0.5);
    q.rootNote = (int) std::floor (num (p.rootNote, 0, 127, 60) + 0.5);
    q.tuneCents = num (p.tuneCents, -kMaxCents, kMaxCents, 0);
    q.sampleRate = num (p.sampleRate, 8000, 384000, 48000);
    q.outputRate = num (p.outputRate, 8000, 384000, 48000);
    q.startOffset = (int64_t) std::floor (num ((double) p.startOffset, 0, 2147483648.0, 0));
    q.gain = num (p.gain, 0, 4, 1);
    q.attack = num (p.attack, 0, kMaxSeconds, 0);
    q.decay = num (p.decay, 0, kMaxSeconds, 0);
    q.sustain = num (p.sustain, 0, 1, 1);
    q.release = num (p.release, 0, kMaxSeconds, 0);
    return q;
}

inline double ratioOf (const Params& q) noexcept
{
    return std::pow (2.0, ((double) (q.note - q.rootNote) + q.tuneCents / 100.0) / 12.0) * (q.sampleRate / q.outputRate);
}

class Voice
{
public:
    // Control or audio thread; no allocation. `buf` must stay alive while the voice is active (pinned by the Graph).
    void start (const mmrt::ClipBuf* b, const Params& params) noexcept
    {
        stream = nullptr;
        begin (b, params, b != nullptr);
    }
    // Streamed variant. `s` (and its BlockPool) must stay alive while the voice is active; the audio thread calls
    // BlockPool::advance() once per callback so evicted blocks are never reused under this voice.
    void start (mmstream::StreamedSample* s, const Params& params) noexcept
    {
        stream = s;
        begin (nullptr, params, s != nullptr);
    }
    void begin (const mmrt::ClipBuf* b, const Params& params, bool on) noexcept
    {
        buf = b; q = normalize (params); ratio = ratioOf (q); active = on;
        i = 0; releaseAt = -1; fadeAt = -1; fadeLen = 0; lastMissPage = -1;
        unity = ratio == 1.0 && q.attack == 0 && q.decay == 0 && q.sustain == 1 && q.gain == 1;
        age = 0; released = false;
    }
    bool isActive() const noexcept { return active; }
    bool isReleased() const noexcept { return released; }
    int64_t frame() const noexcept { return i; }
    void noteOff (int offset) noexcept { if (active && releaseAt < 0) { releaseAt = i + offset; released = true; } }
    void steal (int offset, int frames) noexcept
    {
        if (! active || fadeAt >= 0) return;
        fadeAt = i + offset; fadeLen = std::min (std::max (frames, 0), kMaxFadeFrames);
    }
    void kill() noexcept { active = false; }
    int64_t age = 0;

    // Adds n frames to `out` (mixes); returns false when the voice ended inside this block. Counts underruns.
    bool render (float* out, int n, std::atomic<uint32_t>& underruns) noexcept
    {
        const double sr = q.outputRate;
        const double a = q.attack * sr, d = q.decay * sr, r = q.release * sr;
        const bool plain = unity && releaseAt < 0 && fadeAt < 0;
        const int64_t len = stream ? stream->length() : buf->length.load (std::memory_order_acquire);
        blk = nullptr; blkStart = 0; blkEnd = 0; // block pointers are only valid inside this audio call
        if (stream)
        {
            // ask for everything this block reads plus kPrefetchBlocks further, so the reader stays ahead of the voice
            const int64_t from = (int64_t) std::floor ((double) q.startOffset + (double) i * ratio);
            stream->prefetch (from, (int64_t) std::ceil ((double) n * ratio) + 2 + kPrefetchBlocks * mmstream::kBlockFrames);
        }
        for (int k = 0; k < n; ++k, ++i)
        {
            const double pos = (double) q.startOffset + (double) i * ratio;
            const int64_t i0 = (int64_t) std::floor (pos);
            if (i0 >= len) { active = false; return false; }
            double env = 1.0, fade = 1.0;
            if (! (unity && releaseAt < 0 && fadeAt < 0))
            {
                env = envelope (i, a, d, r);
                if (env == 0.0 && releaseAt >= 0 && i >= releaseAt) { active = false; return false; }
                if (fadeAt >= 0 && i >= fadeAt)
                {
                    if (fadeLen <= 0 || i - fadeAt >= fadeLen) { active = false; return false; }
                    fade = 1.0 - (double) (i - fadeAt) / (double) fadeLen;
                }
            }
            const double frac = pos - (double) i0;
            const double s0 = read (i0, underruns);
            const double s1 = (frac != 0.0 && i0 + 1 < len) ? read (i0 + 1, underruns) : 0.0;
            const double s = frac == 0.0 ? s0 : s0 + (s1 - s0) * frac;
            out[k] += (float) (plain ? s : s * env * q.gain * fade);
        }
        return true;
    }

private:
    double held (double m, double a, double d) const noexcept
    {
        if (a > 0 && m < a) return m / a;
        const double m2 = m - a;
        if (d > 0 && m2 < d) return 1 + (q.sustain - 1) * (m2 / d);
        return q.sustain;
    }
    double envelope (int64_t n, double a, double d, double r) const noexcept
    {
        if (releaseAt < 0 || n < releaseAt) return held ((double) n, a, d);
        if (r <= 0) return 0;
        const double t = (double) (n - releaseAt);
        if (t >= r) return 0;
        return held ((double) releaseAt, a, d) * (1 - t / r);
    }
    double read (int64_t frame, std::atomic<uint32_t>& underruns) noexcept
    {
        if (stream)
        {
            if (frame < blkStart || frame >= blkEnd)
            {
                int64_t avail = 0;
                blk = stream->frames (frame, avail);
                if (! blk)
                {
                    const int64_t b = frame / mmstream::kBlockFrames;
                    if (b != lastMissPage) { lastMissPage = b; underruns.fetch_add (1, std::memory_order_relaxed); stream->countUnderrun(); }
                    blkStart = blkEnd = 0;
                    return 0.0;
                }
                blkStart = frame; blkEnd = frame + avail;
            }
            const float* p = blk + (size_t) (frame - blkStart) * 2;
            return (double) ((p[0] + p[1]) * 0.5f);
        }
        const int64_t page = frame / mmrt::kPageFrames;
        if (page >= buf->pages || ! buf->pageReady (page))
        {
            if (page != lastMissPage) { lastMissPage = page; underruns.fetch_add (1, std::memory_order_relaxed); }
            return 0.0;
        }
        const float* p = buf->data.data() + (size_t) frame * 2;
        return (double) ((p[0] + p[1]) * 0.5f);
    }

    static constexpr int64_t kPrefetchBlocks = 4; // ~340 ms at 48 kHz unity pitch
    const mmrt::ClipBuf* buf = nullptr;
    mmstream::StreamedSample* stream = nullptr;
    const float* blk = nullptr; // cached resident block for the current render call only
    int64_t blkStart = 0, blkEnd = 0;
    Params q;
    double ratio = 1;
    int64_t i = 0, releaseAt = -1, fadeAt = -1, lastMissPage = -1;
    int fadeLen = 0;
    bool active = false, unity = false, released = false;
};

struct Note
{
    int64_t start = 0;      // timeline sample of note-on
    int64_t release = -1;   // timeline sample of note-off, -1 = held until the sample ends
    int note = 60;
    double gain = 1;        // velocity gain already mapped by the caller
};

// DAW-D10 cp4: control-thread running total of sampler frames (design review: sampler cap = 1/4 of kMaxStoreFrames, summed
// across all sampler patches, separate from the shared clip budget so a big bank cannot starve clips). Not thread safe:
// owned by the control side. An over-budget reserve returns an error string; the caller shows DspRefused and plays nothing.
class SamplerBudget
{
public:
    static constexpr int64_t kCapFrames = mmrt::kMaxStoreFrames / 4;
    std::string reserve (int64_t frames)
    {
        if (frames < 1) return "sampler sample is empty";
        if (frames > kCapFrames - total) return "sampler memory limit reached";
        total += frames;
        return {};
    }
    void release (int64_t frames) noexcept { total = std::max<int64_t> (0, total - std::max<int64_t> (0, frames)); }
    int64_t used() const noexcept { return total; }
private:
    int64_t total = 0;
};

// Plays a prepared, sorted list of notes (the live MIDI path is a later checkpoint). The transport must be contiguous:
// a seek or stop ends every voice and notes that started before the new position are not chased.
class SamplerSource final : public mmrt::MonoSource
{
public:
    // Control thread. Returns null + error on invalid input.
    static std::shared_ptr<SamplerSource> create (uint64_t owner, double rate, std::shared_ptr<mmrt::ClipBuf> buf, const Params& params,
                                                  std::vector<Note> notes, int voices, std::string& error)
    {
        error.clear();
        if (owner == 0) { error = "instrument sources unavailable"; return {}; }
        if (! buf || buf->length.load() < 1) { error = "sampler has no sample"; return {}; }
        if (voices < 1 || voices > kMaxVoices) { error = "voice count out of range"; return {}; }
        if (! (rate >= 8000 && rate <= 384000)) { error = "invalid sample rate"; return {}; }
        for (size_t k = 1; k < notes.size(); ++k)
            if (notes[k].start < notes[k - 1].start) { error = "notes are not sorted"; return {}; }
        auto s = std::shared_ptr<SamplerSource> (new SamplerSource (owner, rate, std::move (buf), params, std::move (notes), voices));
        return s;
    }
    uint32_t underrunCount() const noexcept { return underruns.load (std::memory_order_relaxed); }
    int activeVoices() const noexcept { int c = 0; for (int k = 0; k < count; ++k) c += pool[(size_t) k].isActive(); return c; }

    bool renderMono (float* output, int n, const mmrt::MonoSourceContext& ctx) noexcept override
    {
        if (! output || n <= 0 || n > mmrt::kMaxBlock) return false;
        std::fill_n (output, n, 0.0f);
        if (ctx.sampleRate != preparedSampleRate || ctx.timelineSample < 0) return false;
        if (! ctx.playing) { killAll(); nextTimeline = -1; return true; }
        if (nextTimeline != ctx.timelineSample)
        {
            killAll(); // seek / first play: no chase
            next = 0;
            while (next < notes.size() && notes[next].start < ctx.timelineSample) ++next;
        }
        nextTimeline = ctx.timelineSample + n;
        int done = 0;
        for (;;)
        {
            // earliest event inside this block: a note-on or a note-off of a sounding voice
            int evOffset = n;
            if (next < notes.size() && notes[next].start < ctx.timelineSample + n)
                evOffset = (int) (notes[next].start - ctx.timelineSample);
            for (int k = 0; k < count; ++k)
            {
                const int64_t ro = pool[(size_t) k].isActive() ? releaseTimeline[(size_t) k] : -1;
                if (ro >= ctx.timelineSample + done && ro < ctx.timelineSample + n) evOffset = std::min (evOffset, (int) (ro - ctx.timelineSample));
            }
            evOffset = std::max (evOffset, done);
            if (evOffset > done) { mix (output + done, evOffset - done); done = evOffset; }
            if (evOffset >= n) break;
            // apply releases at this sample, then note-ons
            for (int k = 0; k < count; ++k)
                if (pool[(size_t) k].isActive() && releaseTimeline[(size_t) k] == ctx.timelineSample + evOffset) { pool[(size_t) k].noteOff (0); releaseTimeline[(size_t) k] = -1; }
            while (next < notes.size() && notes[next].start == ctx.timelineSample + evOffset) startVoice (notes[next++], evOffset);
        }
        return true;
    }

private:
    SamplerSource (uint64_t owner, double rate, std::shared_ptr<mmrt::ClipBuf> b, const Params& p, std::vector<Note> ns, int voices)
        : MonoSource (owner, rate), buf (std::move (b)), base (p), notes (std::move (ns)), count (voices)
    {
        base.outputRate = rate;
        base.sampleRate = std::isnan (p.sampleRate) ? rate : p.sampleRate;
        for (auto& r : releaseTimeline) r = -1;
    }
    void killAll() noexcept
    {
        for (int k = 0; k < count; ++k) { pool[(size_t) k].kill(); releaseTimeline[(size_t) k] = -1; }
        for (auto& g : ghosts) g.kill();
    }
    void mix (float* out, int frames) noexcept
    {
        for (int k = 0; k < count; ++k)
            if (pool[(size_t) k].isActive() && ! pool[(size_t) k].render (out, frames, underruns)) releaseTimeline[(size_t) k] = -1;
        for (int k = 0; k < kMaxVoices; ++k)
            if (ghosts[(size_t) k].isActive()) ghosts[(size_t) k].render (out, frames, underruns);
    }
    void startVoice (const Note& nt, int) noexcept
    {
        int slot = -1;
        for (int k = 0; k < count && slot < 0; ++k) if (! pool[(size_t) k].isActive()) slot = k;
        if (slot < 0)
        {
            // steal: oldest released first, then oldest. The stolen voice fades out over kStealFadeFrames, so it keeps
            // its slot until it ends; this note takes the next free slot, or (all fading) the oldest one is cut hard.
            int pick = -1;
            for (int k = 0; k < count; ++k)
            {
                const auto& v = pool[(size_t) k];
                if (pick < 0 || (v.isReleased() && ! pool[(size_t) pick].isReleased()) || (v.isReleased() == pool[(size_t) pick].isReleased() && v.age < pool[(size_t) pick].age)) pick = k;
            }
            // The displaced voice is copied into a ghost slot that fades out over kStealFadeFrames (no click).
            int g = -1;
            for (int k = 0; k < kMaxVoices && g < 0; ++k) if (! ghosts[(size_t) k].isActive()) g = k;
            if (g < 0) g = 0; // all ghosts busy: replace the first (still a bounded, allocation-free hard cut of that tail)
            ghosts[(size_t) g] = pool[(size_t) pick];
            ghosts[(size_t) g].steal (0, kStealFadeFrames);
            slot = pick;
        }
        Params p = base; p.note = nt.note; p.gain = nt.gain;
        pool[(size_t) slot].start (buf.get(), p);
        pool[(size_t) slot].age = ++ageCounter;
        releaseTimeline[(size_t) slot] = nt.release;
    }

    std::shared_ptr<mmrt::ClipBuf> buf;
    Params base;
    const std::vector<Note> notes;
    const int count;
    std::array<Voice, kMaxVoices> pool {}, ghosts {};
    std::array<int64_t, kMaxVoices> releaseTimeline {};
    std::atomic<uint32_t> underruns { 0 };
    size_t next = 0;
    int64_t nextTimeline = -1, ageCounter = 0;
};
}
