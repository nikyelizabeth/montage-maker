// R12b-monitoring: speaker stage of the monitor section (speaker map, per-speaker trim and distance delay, bass management).
// Header-only, no JUCE, no allocation after construction, no locks. Mirrors src/shared/monitorSpeakers.ts.
//
// Threads
//   configure()  control thread: validates and stores the active speaker set into atomics, then bumps `gen`.
//   identity()   any thread: true while the stored map equals the plain stereo write (Left -> out 0, Right -> out 1, no Sub,
//                unity trims, no delay). The engine then keeps its original device write, so the default is bit-identical.
//   process()    audio thread only. Reloads the atomics when `gen` or the sample rate changed (filter coefficients are computed
//                there: a few sin/cos, no allocation), then ADDS each speaker's signal to its device output channel.
//
// The stage sits after the mix, the bounce/capture taps and the monitor bus, at the device write: it changes only what the
// speakers play, never the mix, a bounce or an export. Bass management (only with a Sub output): LR4 crossover (two cascaded
// 2nd-order Butterworth sections per branch), Left/Right high-passed, the low-passed L+R sum to the Sub. Without bass management
// the Sub is silent (a stereo master carries no LFE). A delay change jumps the read position (a setup step, not a performance
// control); trims ramp over about 5 ms.
#pragma once

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <string>

namespace mmmon
{
constexpr int kSpeakers = 3;                // 0 Left, 1 Right, 2 Sub
constexpr float kSpeakerMaxDelayMs = 20.0f; // about 6.9 m of air
constexpr int kSpeakerDelayCap = 8192;      // >= 20 ms at 384 kHz (7680 samples) + 1
constexpr float kCrossoverMinHz = 40.0f, kCrossoverMaxHz = 200.0f;
constexpr float kSpeakerMaxTrim = 3.9810717f; // +12 dB
constexpr float kSpeakerMinTrim = 0.0630957f; // -24 dB

// 2nd-order section, transposed direct form II, double state (an 80 Hz section at 384 kHz is too close to DC for float state).
struct SpeakerBiquad
{
    double b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
    // RBJ Butterworth (Q = 1/sqrt 2) low or high pass; the same formula as butterworth2() in src/shared/monitorSpeakers.ts.
    void design (double fc, double rate, bool high) noexcept
    {
        fc = std::min (std::max (fc, 1.0), rate * 0.45);
        const double w = 2.0 * 3.14159265358979323846 * fc / rate;
        const double cw = std::cos (w), alpha = std::sin (w) / (2.0 * 0.70710678118654752440);
        const double a0 = 1.0 + alpha, k = high ? (1.0 + cw) / 2.0 : (1.0 - cw) / 2.0;
        b0 = k / a0; b1 = (high ? -2.0 * k : 2.0 * k) / a0; b2 = k / a0; a1 = -2.0 * cw / a0; a2 = (1.0 - alpha) / a0;
    }
    void reset() noexcept { z1 = z2 = 0.0; }
    double step (double x) noexcept
    {
        const double y = b0 * x + z1;
        z1 = b1 * x - a1 * y + z2;
        z2 = b2 * x - a2 * y;
        return y;
    }
};

class SpeakerStage
{
public:
    // ---- control thread ---------------------------------------------------------------------------------------------------
    // outs: device output channel per speaker (-1 = not played, 0..63). trims: linear gain (-24..+12 dB). delaysMs: 0..20.
    // crossoverHz: 40..200 (used only with bass management and a Sub output). Returns an empty string on success; on an error
    // nothing changes.
    std::string configure (const int outs[kSpeakers], const float trims[kSpeakers], const float delaysMs[kSpeakers], bool bass, float crossoverHz)
    {
        for (int s = 0; s < kSpeakers; ++s)
        {
            if (outs[s] < -1 || outs[s] > 63) return "bad output channel";
            if (! std::isfinite (trims[s]) || trims[s] < kSpeakerMinTrim * 0.999f || trims[s] > kSpeakerMaxTrim * 1.001f) return "trim out of range";
            if (! std::isfinite (delaysMs[s]) || delaysMs[s] < 0.0f || delaysMs[s] > kSpeakerMaxDelayMs) return "delay out of range";
        }
        if (! std::isfinite (crossoverHz) || crossoverHz < kCrossoverMinHz || crossoverHz > kCrossoverMaxHz) return "crossover out of range";
        for (int s = 0; s < kSpeakers; ++s)
        {
            out[s].store (outs[s], std::memory_order_relaxed);
            trim[s].store (trims[s], std::memory_order_relaxed);
            delayMs[s].store (delaysMs[s], std::memory_order_relaxed);
        }
        bassOn.store (bass, std::memory_order_relaxed);
        xoverHz.store (crossoverHz, std::memory_order_relaxed);
        ident.store (outs[0] == 0 && outs[1] == 1 && outs[2] < 0 && trims[0] == 1.0f && trims[1] == 1.0f && delaysMs[0] == 0.0f && delaysMs[1] == 0.0f,
                     std::memory_order_relaxed);
        gen.fetch_add (1, std::memory_order_release);
        return {};
    }
    bool identity() const noexcept { return ident.load (std::memory_order_acquire); }
    // Output channel of a speaker as stored (tests, status).
    int outputOf (int s) const noexcept { return s >= 0 && s < kSpeakers ? out[s].load (std::memory_order_relaxed) : -1; }

    // ---- audio thread ------------------------------------------------------------------------------------------------------
    // l/r: the final stereo speaker signal of this chunk (n frames). out: device outputs of this chunk (offset already applied),
    // ADDED to; the caller clears them first. A speaker whose channel is missing on the device is dropped. No allocation, no lock.
    void process (const float* l, const float* r, int n, float* const* outs, int nOut, double rate) noexcept
    {
        const uint32_t g = gen.load (std::memory_order_acquire);
        if (g != loadedGen || rate != loadedRate) reload (g, rate);
        if (wasIdle)
        {
            for (auto& ring1 : ring) std::fill (ring1, ring1 + kSpeakerDelayCap, 0.0f);
            for (auto& f : hp) f.reset();
            for (auto& f : lp) f.reset();
            for (int s = 0; s < kSpeakers; ++s) curTrim[s] = cfgTrim[s];
            wasIdle = false;
        }
        float* dst[kSpeakers];
        for (int s = 0; s < kSpeakers; ++s) dst[s] = (cfgOut[s] >= 0 && cfgOut[s] < nOut && outs != nullptr) ? outs[cfgOut[s]] : nullptr;
        const bool bm = cfgBass && dst[2] != nullptr;
        if (bm != wasBass) { for (auto& f : hp) f.reset(); for (auto& f : lp) f.reset(); wasBass = bm; }
        const float step = 1.0f / 240.0f; // about 5 ms at 48 kHz
        for (int i = 0; i < n; ++i)
        {
            double sig[kSpeakers];
            // The input can carry monitor/talkback added after the master sanitiser: a NaN/Inf would stick in the
            // double-precision crossover state until the stage resets, so non-finite samples become silence here.
            const double xl = std::isfinite (l[i]) ? (double) l[i] : 0.0, xr = std::isfinite (r[i]) ? (double) r[i] : 0.0;
            if (bm)
            {
                sig[0] = hp[1].step (hp[0].step (xl));
                sig[1] = hp[3].step (hp[2].step (xr));
                sig[2] = lp[1].step (lp[0].step (xl + xr));
            }
            else { sig[0] = xl; sig[1] = xr; sig[2] = 0.0; }
            for (int s = 0; s < kSpeakers; ++s)
            {
                curTrim[s] += std::max (-step, std::min (step, cfgTrim[s] - curTrim[s]));
                float v = (float) sig[s];
                if (cfgDelay[s] > 0)
                {
                    ring[s][wpos] = v;
                    v = ring[s][(wpos - cfgDelay[s] + kSpeakerDelayCap) % kSpeakerDelayCap];
                }
                if (dst[s] != nullptr) dst[s][i] += v * curTrim[s];
            }
            wpos = (wpos + 1) % kSpeakerDelayCap;
        }
        for (int s = 0; s < kSpeakers; ++s) if (std::abs (cfgTrim[s] - curTrim[s]) < 1e-6f) curTrim[s] = cfgTrim[s];
    }
    // Audio thread: the engine wrote the plain stereo path this chunk (identity map, mono device or a measurement). The next
    // process() starts from cleared delay lines and filters at the target trims.
    void idle() noexcept { wasIdle = true; }

private:
    void reload (uint32_t g, double rate) noexcept
    {
        const bool rateChanged = rate != loadedRate;
        loadedGen = g; loadedRate = rate;
        const float xo = xoverHz.load (std::memory_order_relaxed);
        for (int s = 0; s < kSpeakers; ++s)
        {
            cfgOut[s] = out[s].load (std::memory_order_relaxed);
            cfgTrim[s] = trim[s].load (std::memory_order_relaxed);
            const int d = (int) std::lround (delayMs[s].load (std::memory_order_relaxed) * rate / 1000.0);
            const int nd = std::min (kSpeakerDelayCap - 1, std::max (0, d));
            if (nd != cfgDelay[s]) { std::fill (ring[s], ring[s] + kSpeakerDelayCap, 0.0f); cfgDelay[s] = nd; } // no stale audio after a change
        }
        cfgBass = bassOn.load (std::memory_order_relaxed);
        if (rateChanged || xo != cfgXover)
        {
            cfgXover = xo;
            for (auto& f : hp) { f.design (xo, rate, true); f.reset(); }
            for (auto& f : lp) { f.design (xo, rate, false); f.reset(); }
        }
    }

    // control -> audio
    std::atomic<int> out[kSpeakers] { { 0 }, { 1 }, { -1 } };
    std::atomic<float> trim[kSpeakers] { { 1.0f }, { 1.0f }, { 1.0f } };
    std::atomic<float> delayMs[kSpeakers] { { 0.0f }, { 0.0f }, { 0.0f } };
    std::atomic<bool> bassOn { false }, ident { true };
    std::atomic<float> xoverHz { 80.0f };
    std::atomic<uint32_t> gen { 0 };
    // audio thread only
    uint32_t loadedGen = ~0u;
    double loadedRate = 0.0;
    int cfgOut[kSpeakers] { 0, 1, -1 };
    float cfgTrim[kSpeakers] { 1.0f, 1.0f, 1.0f }, curTrim[kSpeakers] { 1.0f, 1.0f, 1.0f };
    int cfgDelay[kSpeakers] { 0, 0, 0 };
    bool cfgBass = false, wasBass = false, wasIdle = true;
    float cfgXover = -1.0f;
    SpeakerBiquad hp[4], lp[2];
    float ring[kSpeakers][kSpeakerDelayCap] {};
    int wpos = 0;
};
} // namespace mmmon
