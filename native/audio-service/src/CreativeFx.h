// Creative inserts of mm-audio-service (task MX-effects-pack): phaser (20), auto-filter (21), transient shaper (22), stereo
// imager (23), bitcrusher / lo-fi (24). Original designs, standard C++17 only, no JUCE, no third-party code.
//
// Real-time rules (as Dsp.h): process() never allocates, locks, does I/O or waits; all state is inside CreativeFx. Every
// processor is strictly sample-sequential (no per-block state), so for constant parameters the output is bit-identical for
// any block size. LFO phase is 0 at reset (render start), so live and offline renders agree. None of them reports latency.
// Parameter layout (p[i], ranges are clamped, never trusted; mirrored in src/shared/audioInserts.ts):
//  20 Phaser       p0 rate Hz 0.01..10, p1 depth 0..1 (sweep = +-2 depth octaves around the centre), p2 centre Hz 100..8000,
//                  p3 stages 2..12 (rounded down to an even number), p4 feedback -0.95..0.95, p5 stereo spread 0..1 (right LFO
//                  phase offset 0..180 deg), p6 rate sync 0/1, p7 note value index (one LFO cycle). Wet only: first-order
//                  all-pass cascade (the insert's dry/wet makes the notches).
//  21 AutoFilter   p0 mode 0 low-pass / 1 band-pass / 2 high-pass, p1 base Hz 40..16000, p2 depth 0..1 (+-3 depth octaves), p3 Q
//                  0.5..12, p4 rate Hz 0.01..10, p5 stereo spread 0..1, p6 rate sync 0/1, p7 note value index, p8 source 0 LFO /
//                  1 envelope follower (the input level opens the filter, 0..+3 depth octaves), p9 follower release ms 10..500.
//                  State-variable filter (TPT), coefficients per sample. Fully in the signal path (dry/wet 1).
//  22 Transient    p0 attack dB -24..24, p1 sustain dB -24..24, p2 detector speed ms 5..100 (slow envelope time), p3 output dB
//                  -24..12. Level independent: gain follows the dB difference between a fast (2 ms) and a slow envelope of the
//                  linked, peak-held level. 0 / 0 / any / 0 = the input bit for bit.
//  23 Imager       p0 low width %, p1 mid width %, p2 high width % (0..200, mid/side per band), p3 crossover 1 Hz 40..1000, p4
//                  crossover 2 Hz 1000..16000, p5 output dB -24..12. Linkwitz-Riley 4th-order crossovers (24 dB/oct); the low band
//                  runs through the f2 all-pass too, so the bands sum to a flat magnitude with a phase shift (no bypass at 100 %).
//  24 Crusher      p0 bits 1..24 (24 = off), p1 sample-rate reduction factor 1..64 (1 = off, fractional allowed), p2 drive dB 0..24
//                  (before the crush), p3 smoothing low-pass Hz 1000..20000 (20000 = off, after the crush), p4 output dB -24..12.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace mmcreative
{
constexpr double kTwoPi = 6.283185307179586;
constexpr int kMaxStages = 12;

inline float clampc (float v, float lo, float hi) { return ! (v >= lo) ? lo : (v > hi ? hi : v); }
inline double dbLin (double db) { return std::pow (10.0, db / 20.0); }

// One-pole smoother coefficient for a time constant in ms.
inline double coefMs (double ms, double rate) { return std::exp (-1.0 / (std::max (0.01, ms) * 0.001 * rate)); }

struct Svf // TPT state-variable filter, one channel, double precision
{
    double s1 = 0, s2 = 0;
    void clear() { s1 = s2 = 0; }
    // g = tan (pi f / rate), k = 1 / Q. Returns low, band, high through the references.
    inline void run (double x, double g, double k, double& lp, double& bp, double& hp)
    {
        const double a1 = 1.0 / (1.0 + g * (g + k));
        const double hpv = (x - (g + k) * s1 - s2) * a1;
        const double bpv = g * hpv + s1;
        const double lpv = g * bpv + s2;
        s1 = g * hpv + bpv;
        s2 = g * bpv + lpv;
        lp = lpv; bp = bpv; hp = hpv;
    }
};

struct CreativeFx
{
    void reset()
    {
        lfo = 0;
        for (int ch = 0; ch < 2; ++ch)
        {
            for (auto& z : apZ[ch]) z = 0;
            phFb[ch] = 0; svf[ch].clear(); env[ch] = 0;
            for (auto& f : lr[ch]) f.clear();
            held[ch] = 0; crushLp[ch] = 0;
        }
        rect = fastEnv = slowEnv = 0; tsGain = 1;
        holdPhase = 0.0; // sample the very first frame
    }

    // ---- phaser ----
    // bpmAt (i) = the tempo at frame i of the block (Dsp.h passes a TempoCursor lookup); only called when `sync`.
    template <typename BpmAt>
    void phaser (const float* p, float* L, float* R, int n, double rate, bool sync, BpmAt&& bpmAt, double beats)
    {
        const double fc = clampc (p[2], 100, 8000);
        const double depth = clampc (p[1], 0, 1) * 2.0; // octaves each side
        const int stages = std::clamp (((int) std::lround (clampc (p[3], 2, kMaxStages)) / 2) * 2, 2, kMaxStages);
        const double fb = clampc (p[4], -0.95f, 0.95f);
        const double off = 0.5 * clampc (p[5], 0, 1); // right channel phase offset, cycles
        double inc = clampc (p[0], 0.01f, 10) / rate;
        float* io[2] = { L, R };
        for (int i = 0; i < n; ++i)
        {
            if (sync) inc = bpmAt (i) / (60.0 * beats) / rate;
            for (int ch = 0; ch < 2; ++ch)
            {
                const double ph = lfo + (ch == 1 ? off : 0.0);
                const double f = std::clamp (fc * std::exp2 (depth * std::sin (kTwoPi * ph)), 20.0, 0.45 * rate);
                const double t = std::tan (3.141592653589793 * f / rate);
                const double a = (t - 1.0) / (t + 1.0);
                double x = (double) io[ch][i] + fb * phFb[ch];
                for (int s = 0; s < stages; ++s)
                {
                    const double y = a * x + apZ[ch][s];
                    apZ[ch][s] = x - a * y;
                    x = y;
                }
                phFb[ch] = flushD (x);
                io[ch][i] = (float) x;
            }
            lfo += inc;
            if (lfo >= 1.0) lfo -= std::floor (lfo);
        }
    }

    // ---- auto-filter ----
    template <typename BpmAt>
    void autoFilter (const float* p, float* L, float* R, int n, double rate, bool sync, BpmAt&& bpmAt, double beats)
    {
        const int mode = std::clamp ((int) std::lround (p[0]), 0, 2);
        const double base = clampc (p[1], 40, 16000);
        const double depth = clampc (p[2], 0, 1) * 3.0;
        const double k = 1.0 / clampc (p[3], 0.5f, 12);
        const double off = 0.5 * clampc (p[5], 0, 1);
        const bool follow = p[8] >= 0.5f;
        const double rel = coefMs (clampc (p[9], 10, 500), rate), att = coefMs (1.0, rate);
        double inc = clampc (p[4], 0.01f, 10) / rate;
        float* io[2] = { L, R };
        for (int i = 0; i < n; ++i)
        {
            if (sync) inc = bpmAt (i) / (60.0 * beats) / rate;
            for (int ch = 0; ch < 2; ++ch)
            {
                const double x = io[ch][i];
                double m;
                if (follow)
                {
                    const double a = std::fabs (x);
                    env[ch] = a > env[ch] ? att * env[ch] + (1.0 - att) * a : rel * env[ch] + (1.0 - rel) * a;
                    env[ch] = flushD (env[ch]);
                    m = std::min (1.0, env[ch] * 2.0); // full scale -6 dBFS opens the filter all the way
                }
                else m = std::sin (kTwoPi * (lfo + (ch == 1 ? off : 0.0)));
                const double f = std::clamp (base * std::exp2 (depth * m), 20.0, 0.45 * rate);
                const double g = std::tan (3.141592653589793 * f / rate);
                double lp, bp, hp;
                svf[ch].run (x, g, k, lp, bp, hp);
                io[ch][i] = (float) (mode == 0 ? lp : (mode == 1 ? bp * k : hp)); // k: unity gain band-pass peak
            }
            lfo += inc;
            if (lfo >= 1.0) lfo -= std::floor (lfo);
        }
    }

    // ---- transient shaper ----
    void transient (const float* p, float* L, float* R, int n, double rate)
    {
        const double atkDb = clampc (p[0], -24, 24), susDb = clampc (p[1], -24, 24), outDb = clampc (p[3], -24, 12);
        if (atkDb == 0.0 && susDb == 0.0 && outDb == 0.0) return; // exact passthrough
        // The rectified level is first held with an 8 ms release (a steady tone gives a steady level, not a ripple), then followed
        // by a fast (2 ms) and a slow (p2 ms) one-pole; their dB difference is ~0 on a steady tone, + at an onset, - in a decay.
        const double hold = coefMs (8.0, rate), fastC = coefMs (2.0, rate);
        const double slowC = coefMs (clampc (p[2], 5, 100), rate);
        const double glide = coefMs (1.0, rate);
        const double out = dbLin (outDb);
        for (int i = 0; i < n; ++i)
        {
            const double a = std::max (std::fabs ((double) L[i]), std::fabs ((double) R[i]));
            rect = std::max (a, rect * hold);
            fastEnv = fastC * fastEnv + (1.0 - fastC) * rect;
            slowEnv = slowC * slowEnv + (1.0 - slowC) * rect;
            rect = flushD (rect); fastEnv = flushD (fastEnv); slowEnv = flushD (slowEnv);
            double d = 0.0; // dB the fast envelope is above (+: attack) or below (-: decay) the slow one
            if (slowEnv > 1.0e-6) d = 20.0 * std::log10 ((fastEnv + 1.0e-9) / slowEnv);
            else if (fastEnv > 1.0e-6) d = 6.0;
            const double wa = std::clamp ((d - 1.0) / 5.0, 0.0, 1.0), ws = std::clamp ((-d - 1.0) / 5.0, 0.0, 1.0); // 1 dB dead band
            const double target = dbLin (atkDb * wa + susDb * ws);
            tsGain = glide * tsGain + (1.0 - glide) * target;
            const float g = (float) (tsGain * out);
            L[i] *= g; R[i] *= g;
        }
    }

    // ---- stereo imager ----
    void imager (const float* p, float* L, float* R, int n, double rate)
    {
        const double wl = clampc (p[0], 0, 200) * 0.01, wm = clampc (p[1], 0, 200) * 0.01, wh = clampc (p[2], 0, 200) * 0.01;
        const double f1 = clampc (p[3], 40, 1000), f2 = std::max (f1 * 1.01, (double) clampc (p[4], 1000, 16000));
        const double g1 = std::tan (3.141592653589793 * f1 / rate), g2 = std::tan (3.141592653589793 * std::min (f2, 0.45 * rate) / rate);
        const double out = dbLin (clampc (p[5], -24, 12));
        const double k = 1.4142135623730951; // Butterworth Q = 1/sqrt 2 (two cascaded = a Linkwitz-Riley 4th-order crossover)
        // LR4 bands: low = LP4 (f1), mid = HP4 (f1) then LP4 (f2), high = HP4 (f1) then HP4 (f2); the low band also runs through
        // the f2 crossover's all-pass (LP4 + HP4) so the three bands sum to a flat magnitude (a phase shift only, no bypass at 100 %).
        auto lr4 = [&] (Svf* s, double x, double g, double& lo, double& hi)
        {
            double lp1, lp2, hp1, hp2, bp;
            s[0].run (x, g, k, lp1, bp, hp1);   // low-pass stage 1 (its high-pass output is not used)
            s[1].run (lp1, g, k, lp2, bp, hp2); // low-pass stage 2
            lo = lp2;
            double lpx;
            s[2].run (x, g, k, lpx, bp, hp1);   // high-pass stage 1
            s[3].run (hp1, g, k, lpx, bp, hp2); // high-pass stage 2
            hi = hp2;
        };
        for (int i = 0; i < n; ++i)
        {
            double band[3][2];
            for (int ch = 0; ch < 2; ++ch)
            {
                const double x = ch == 0 ? L[i] : R[i];
                Svf* s = lr[ch];
                double lo1, hi1, mid, high, cl, ch2;
                lr4 (s, x, g1, lo1, hi1);
                lr4 (s + 4, hi1, g2, mid, high);
                lr4 (s + 8, lo1, g2, cl, ch2);
                band[0][ch] = cl + ch2; band[1][ch] = mid; band[2][ch] = high;
            }
            double oL = 0, oR = 0;
            const double w[3] = { wl, wm, wh };
            for (int b = 0; b < 3; ++b)
            {
                const double mid = 0.5 * (band[b][0] + band[b][1]), side = 0.5 * (band[b][0] - band[b][1]) * w[b];
                oL += mid + side; oR += mid - side;
            }
            L[i] = (float) (oL * out); R[i] = (float) (oR * out);
        }
    }

    // ---- bitcrusher / lo-fi ----
    void crusher (const float* p, float* L, float* R, int n, double rate)
    {
        const double bits = clampc (p[0], 1, 24);
        const double factor = clampc (p[1], 1, 64);
        const double drive = dbLin (clampc (p[2], 0, 24));
        const double lpHz = clampc (p[3], 1000, 20000);
        const bool lpOn = lpHz < 19999.5 && lpHz < 0.45 * rate;
        const double lpA = lpOn ? 1.0 - std::exp (-kTwoPi * lpHz / rate) : 1.0;
        const double out = dbLin (clampc (p[4], -24, 12));
        const bool crush = bits < 23.999;
        const double levels = std::exp2 (bits - 1.0);
        float* io[2] = { L, R };
        for (int i = 0; i < n; ++i)
        {
            const bool take = holdPhase <= 0.0; // a new sample every `factor` frames (the first frame always)
            if (take) holdPhase += factor;
            holdPhase -= 1.0;
            for (int ch = 0; ch < 2; ++ch)
            {
                if (take)
                {
                    double x = (double) io[ch][i] * drive;
                    if (crush) x = std::round (std::clamp (x, -1.0, 1.0) * levels) / levels;
                    held[ch] = x;
                }
                double y = held[ch];
                if (lpOn) { crushLp[ch] += lpA * (y - crushLp[ch]); crushLp[ch] = flushD (crushLp[ch]); y = crushLp[ch]; }
                io[ch][i] = (float) (y * out);
            }
        }
    }

private:
    static double flushD (double v) { return std::fabs (v) < 1.0e-15 ? 0.0 : v; }

    double lfo = 0;
    double apZ[2][kMaxStages] = {};
    double phFb[2] = {};
    Svf svf[2];
    Svf lr[2][12]; // imager: three LR4 crossovers (4 filters each) per channel
    double env[2] = {};
    double rect = 0, fastEnv = 0, slowEnv = 0, tsGain = 1;
    double held[2] = {}, crushLp[2] = {};
    double holdPhase = 0.0;
};
} // namespace mmcreative
