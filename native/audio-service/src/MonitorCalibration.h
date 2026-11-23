// IMM-calibration cp2: N-speaker calibration stage of the monitor section (per-speaker output, trim, distance delay, capped
// pink-noise test burst). Header-only, no JUCE, no allocation after construction, no locks. Mirrors src/shared/speakerCalibration.ts.
//
// Threads
//   configure()/stopTone()  control thread: validate, store into atomics, bump `gen` (and `toneGen` for a new burst).
//   active()                any thread: true while a non-stereo layout is configured. The engine then writes the device through this
//                           stage instead of the stereo SpeakerStage; inactive = the old write, bit-identical.
//   process()               audio thread only. Reloads the atomics when a generation changed; ADDS to the device outputs.
//
// The stage sits at the device write like SpeakerStage: it changes what the speakers play, never the mix, a bounce or an export.
// The master is stereo today, so speaker 0 plays L, speaker 1 plays R, the others are silent apart from the test burst (a real
// N-channel master feeds the same per-speaker trim/delay later). The test burst is added AFTER trim and delay so its level is an
// absolute value: at most kToneMaxDb (-20 dBFS peak, clamped again here), at most kToneMaxSeconds (10 s, stops by itself), faded
// in and out over about 10 ms. Only a speaker that has a played output can carry it.
#pragma once

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <memory>
#include <string>

namespace mmmon
{
constexpr int kCalSpeakers = 32;
constexpr int kCalDelayCap = 8192;          // >= 20 ms at 384 kHz + 1 (same as SpeakerStage)
constexpr float kCalMaxDelayMs = 20.0f;
constexpr float kCalToneMaxDb = -20.0f, kCalToneMinDb = -60.0f;
constexpr float kCalToneMinSeconds = 0.25f, kCalToneMaxSeconds = 10.0f;

class CalibrationStage
{
public:
    // ---- control thread ---------------------------------------------------------------------------------------------------
    // n: 2..32 speakers. outs: device output channel (-1 = not played, 0..63). trims: linear gain (-24..+12 dB). delaysMs: 0..20.
    // toneSpeaker < 0 = no burst (and stops a running one). Returns an empty string on success; on an error nothing changes.
    std::string configure (int n, const int* outs, const float* trims, const float* delaysMs, int toneSpeaker, float toneDb, float toneSeconds)
    {
        if (n < 2 || n > kCalSpeakers) return "bad speaker count";
        for (int s = 0; s < n; ++s)
        {
            if (outs[s] < -1 || outs[s] > 63) return "bad output channel";
            if (! std::isfinite (trims[s]) || trims[s] < 0.0630957f * 0.999f || trims[s] > 3.9810717f * 1.001f) return "trim out of range";
            if (! std::isfinite (delaysMs[s]) || delaysMs[s] < 0.0f || delaysMs[s] > kCalMaxDelayMs) return "delay out of range";
        }
        if (toneSpeaker >= 0)
        {
            if (toneSpeaker >= n || outs[toneSpeaker] < 0) return "bad test tone speaker";
            if (! std::isfinite (toneDb) || toneDb < kCalToneMinDb || toneDb > kCalToneMaxDb) return "test tone out of range";
            if (! std::isfinite (toneSeconds) || toneSeconds < kCalToneMinSeconds || toneSeconds > kCalToneMaxSeconds) return "test tone out of range";
        }
        for (int s = 0; s < n; ++s)
        {
            out[s].store (outs[s], std::memory_order_relaxed);
            trim[s].store (trims[s], std::memory_order_relaxed);
            delayMs[s].store (delaysMs[s], std::memory_order_relaxed);
        }
        count.store (n, std::memory_order_relaxed);
        toneSpk.store (toneSpeaker, std::memory_order_relaxed);
        toneAmp.store (std::pow (10.0f, toneDb / 20.0f), std::memory_order_relaxed);
        toneSec.store (toneSeconds, std::memory_order_relaxed);
        gen.fetch_add (1, std::memory_order_release);
        if (toneSpeaker >= 0) toneGen.fetch_add (1, std::memory_order_release); // restarts the burst
        on.store (true, std::memory_order_release);
        return {};
    }
    // Stops a running burst (device close, blur, Escape). The calibration itself stays.
    void stopTone() noexcept { toneSpk.store (-1, std::memory_order_relaxed); toneGen.fetch_add (1, std::memory_order_release); }
    // Back to the plain stereo write (layout 2.0 again).
    void deactivate() noexcept { on.store (false, std::memory_order_release); stopTone(); }
    bool active() const noexcept { return on.load (std::memory_order_acquire); }
    int outputOf (int s) const noexcept { return s >= 0 && s < kCalSpeakers ? out[s].load (std::memory_order_relaxed) : -1; }
    // Audio thread: seconds of burst left (0 = none). Tests and status.
    int toneSamplesLeft() const noexcept { return toneLeft; }

    // ---- audio thread ------------------------------------------------------------------------------------------------------
    // l/r: the stereo speaker signal of this chunk (n frames). outs: device outputs of this chunk (offset applied), ADDED to; the
    // caller clears them first. A speaker whose channel is missing on the device is dropped. No allocation, no lock.
    void process (const float* l, const float* r, int n, float* const* outs, int nOut, double rate) noexcept
    {
        const uint32_t g = gen.load (std::memory_order_acquire);
        if (g != loadedGen) reload (g, rate);
        const uint32_t tg = toneGen.load (std::memory_order_acquire);
        if (tg != loadedToneGen)
        {
            loadedToneGen = tg;
            cfgToneSpk = toneSpk.load (std::memory_order_relaxed);
            cfgToneAmp = std::min (toneAmp.load (std::memory_order_relaxed), 0.1f); // -20 dBFS, again
            const float sec = std::min (kCalToneMaxSeconds, std::max (0.0f, toneSec.load (std::memory_order_relaxed)));
            toneLeft = cfgToneSpk >= 0 ? (int) (sec * (float) rate) : 0;
            toneEnv = 0.0f;
        }
        if (wasIdle)
        {
            for (int s = 0; s < kCalSpeakers; ++s) { std::fill (ring[s], ring[s] + kCalDelayCap, 0.0f); curTrim[s] = cfgTrim[s]; }
            wasIdle = false;
        }
        float* dst[kCalSpeakers];
        for (int s = 0; s < cfgCount; ++s) dst[s] = (cfgOut[s] >= 0 && cfgOut[s] < nOut && outs != nullptr) ? outs[cfgOut[s]] : nullptr;
        const float step = 1.0f / 240.0f;               // trim ramp, about 5 ms at 48 kHz
        const float envStep = (float) (1.0 / (0.010 * std::max (rate, 8000.0))); // tone fade, about 10 ms
        for (int i = 0; i < n; ++i)
        {
            const float xl = std::isfinite (l[i]) ? l[i] : 0.0f, xr = std::isfinite (r[i]) ? r[i] : 0.0f;
            for (int s = 0; s < cfgCount; ++s)
            {
                curTrim[s] += std::max (-step, std::min (step, cfgTrim[s] - curTrim[s]));
                float v = s == 0 ? xl : (s == 1 ? xr : 0.0f);
                if (cfgDelay[s] > 0)
                {
                    ring[s][wpos] = v;
                    v = ring[s][(wpos - cfgDelay[s] + kCalDelayCap) % kCalDelayCap];
                }
                if (dst[s] != nullptr) dst[s][i] += v * curTrim[s];
            }
            if (toneLeft > 0 && cfgToneSpk >= 0 && cfgToneSpk < cfgCount)
            {
                const int fadeOut = (int) (1.0f / envStep);
                const float target = toneLeft > fadeOut ? 1.0f : 0.0f;
                toneEnv += std::max (-envStep, std::min (envStep, target - toneEnv));
                float v = pink() * cfgToneAmp * toneEnv;
                v = std::max (-cfgToneAmp, std::min (cfgToneAmp, v)); // never above the cap, whatever the filter does
                if (dst[cfgToneSpk] != nullptr) dst[cfgToneSpk][i] += v;
                --toneLeft;
            }
            wpos = (wpos + 1) % kCalDelayCap;
        }
        for (int s = 0; s < cfgCount; ++s) if (std::abs (cfgTrim[s] - curTrim[s]) < 1e-6f) curTrim[s] = cfgTrim[s];
    }
    // Audio thread: the engine wrote another path this chunk; the next process() starts from cleared delay lines.
    void idle() noexcept { wasIdle = true; toneLeft = 0; }

private:
    // Paul Kellet's economy pink filter on a xorshift white source (about -3 dB/oct; peak ~ +-0.9 after the scale).
    float pink() noexcept
    {
        rng ^= rng << 13; rng ^= rng >> 17; rng ^= rng << 5;
        const float w = (float) ((double) (int32_t) rng / 2147483648.0);
        b0 = 0.99886f * b0 + w * 0.0555179f;
        b1 = 0.99332f * b1 + w * 0.0750759f;
        b2 = 0.96900f * b2 + w * 0.1538520f;
        b3 = 0.86650f * b3 + w * 0.3104856f;
        b4 = 0.55000f * b4 + w * 0.5329522f;
        b5 = -0.7616f * b5 - w * 0.0168980f;
        const float y = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362f) * 0.11f;
        b6 = w * 0.115926f;
        return y;
    }
    void reload (uint32_t g, double rate) noexcept
    {
        loadedGen = g;
        cfgCount = std::min (kCalSpeakers, std::max (0, count.load (std::memory_order_relaxed)));
        for (int s = 0; s < cfgCount; ++s)
        {
            cfgOut[s] = out[s].load (std::memory_order_relaxed);
            cfgTrim[s] = trim[s].load (std::memory_order_relaxed);
            const int d = (int) std::lround (delayMs[s].load (std::memory_order_relaxed) * rate / 1000.0);
            const int nd = std::min (kCalDelayCap - 1, std::max (0, d));
            if (nd != cfgDelay[s]) { std::fill (ring[s], ring[s] + kCalDelayCap, 0.0f); cfgDelay[s] = nd; }
        }
    }

    // control -> audio
    std::atomic<int> out[kCalSpeakers] {};
    std::atomic<float> trim[kCalSpeakers] {};
    std::atomic<float> delayMs[kCalSpeakers] {};
    std::atomic<int> count { 0 }, toneSpk { -1 };
    std::atomic<float> toneAmp { 0.0f }, toneSec { 0.0f };
    std::atomic<bool> on { false };
    std::atomic<uint32_t> gen { 0 }, toneGen { 0 };
    // audio thread only
    uint32_t loadedGen = ~0u, loadedToneGen = 0;
    int cfgCount = 0, cfgOut[kCalSpeakers] {}, cfgDelay[kCalSpeakers] {}, cfgToneSpk = -1, toneLeft = 0, wpos = 0;
    float cfgTrim[kCalSpeakers] {}, curTrim[kCalSpeakers] {}, cfgToneAmp = 0.0f, toneEnv = 0.0f;
    bool wasIdle = true;
    uint32_t rng = 0x9E3779B9u;
    float b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    // 1 MiB of delay lines: heap-allocated once at construction (the Engine lives on the service's 1 MiB main-thread stack).
    struct Ring
    {
        std::unique_ptr<float[]> mem { new float[(size_t) kCalSpeakers * kCalDelayCap]() };
        float* operator[] (int s) noexcept { return mem.get() + (size_t) s * kCalDelayCap; }
    } ring;
};
} // namespace mmmon
