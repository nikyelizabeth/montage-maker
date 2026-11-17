// Multiband compressor (built-in insert type 16, MX-7). Header only, standard C++17, included by Dsp.h after Bq.
//
// Parameters (p[0..31]; ranges are clamped, never trusted):
//   p0      bands 3..5
//   p1..p4  crossover frequencies Hz (20..20000). Only the first bands - 1 are used; each is kept at least 1.2x above the
//           previous one and below 0.45 x rate, so a crossover never folds over another.
//   band b (0..4) at p5 + 5b: threshold dB (-60..0), ratio (1..20; 1 = the band is not compressed), attack ms (0.1..200),
//           release ms (5..2000), gain dB (-24..24, after the compression)
//   p30     look-ahead ms (0..10, reported as latency; detector hears the input that many frames before the audio)
//   p31     output dB (-24..24)
// Knee: fixed 6 dB soft knee (the compressor's default). Detector: per band, stereo linked peak.
//
// Crossovers: Linkwitz-Riley 4th order (two Butterworth biquads) in a tree. Every band split off earlier goes through the
// matching 2nd-order allpass of each later split, so all bands share one phase response and their sum is an allpass: with
// every band at ratio 1 and gain 0 dB the magnitude is flat (dsp_test: within 0.05 dB) at no latency. Minimum phase only:
// a linear-phase crossover needs long FIRs (hundreds of ms of latency and large buffers per insert) and is not built.
//
// Real-time rules as Dsp.h: audio thread only in process(), no allocation, no locks, strictly sample-sequential (output is
// bit-identical for any block size with constant parameters). Coefficients are designed once per call (block).
#pragma once

namespace mmdsp
{
constexpr int kMbMaxBands = 5;
constexpr int kMbParamsPerBand = 5;
constexpr int kMbBandBase = 5;     // p index of band 0's threshold
constexpr int kMbLookParam = 30;
constexpr int kMbOutParam = 31;
constexpr double kMbKnee = 6.0;

inline int mbBands (const float* p) { return std::clamp ((int) std::lround (clampf (p[0], 3, 5)), 3, kMbMaxBands); }
// Look-ahead in frames (p30 ms, 0..10; at most kMaxLat).
inline int mbLook (const float* p, double rate) { return std::clamp ((int) std::lround (clampf (p[kMbLookParam], 0, 10) * 0.001 * rate), 0, kMaxLat); }
// Crossover frequencies actually used (bands - 1 of them, ascending, >= 1.2x apart, inside 20 Hz .. 0.45 x rate).
inline int mbSplits (const float* p, double rate, double* f)
{
    const int splits = mbBands (p) - 1;
    const double top = 0.45 * rate;
    double prev = 0;
    for (int k = 0; k < splits; ++k)
    {
        double v = clampf (p[1 + k], 20, 20000);
        if (k > 0) v = std::max (v, prev * 1.2);
        f[k] = std::min (v, top / std::pow (1.2, splits - 1 - k));
        prev = f[k];
    }
    return splits;
}

// Linkwitz-Riley crossover tree for up to kMbMaxBands bands. Channel 0 = left, 1 = right (Bq keeps both).
struct MbXover
{
    Bq lp[kMbMaxBands - 1][2], hp[kMbMaxBands - 1][2];
    Bq ap[(kMbMaxBands - 1) * (kMbMaxBands - 2) / 2]; // split k (>= 1) aligns bands j < k: index k(k-1)/2 + j

    void reset()
    {
        for (auto& r : lp) for (auto& b : r) b.reset();
        for (auto& r : hp) for (auto& b : r) b.reset();
        for (auto& b : ap) b.reset();
    }
    // Control of one block: designs the filters for these splits (same values every block = same coefficients).
    void design (const double* f, int splits, double rate)
    {
        constexpr double q = 0.7071067811865476;
        for (int k = 0; k < splits; ++k)
        {
            lp[k][0].lowPass (f[k], q, rate); lp[k][1] = coeffs (lp[k][1], lp[k][0]);
            hp[k][0].highPass (f[k], q, rate); hp[k][1] = coeffs (hp[k][1], hp[k][0]);
            // LR4 low + high = the 2nd-order allpass at f with Q 1/sqrt 2 (same bilinear prewarp as the pair above)
            const double w = Bq::w0 (f[k], rate), c = std::cos (w), al = std::sin (w) / (2.0 * q);
            for (int j = 0; j < k; ++j) ap[k * (k - 1) / 2 + j].set (1 - al, -2 * c, 1 + al, 1 + al, -2 * c, 1 - al);
        }
    }
    // One sample of channel ch into bands out[0..splits].
    void split (int ch, float x, int splits, float* out)
    {
        float rest = x;
        for (int k = 0; k < splits; ++k)
        {
            out[k] = lp[k][1].tick (ch, lp[k][0].tick (ch, rest));
            rest = hp[k][1].tick (ch, hp[k][0].tick (ch, rest));
            for (int j = 0; j < k; ++j) out[j] = ap[k * (k - 1) / 2 + j].tick (ch, out[j]);
        }
        out[splits] = rest;
    }
private:
    // b with a's coefficients and b's own state
    static Bq coeffs (Bq b, const Bq& a) { b.b0 = a.b0; b.b1 = a.b1; b.b2 = a.b2; b.a1 = a.a1; b.a2 = a.a2; return b; }
};

struct Multiband
{
    MbXover main, det;     // det: the undelayed input for the detectors when look-ahead is on (same filters as main)
    double gr[kMbMaxBands] = {}; // gain reduction per band, dB (<= 0)
    int curBands = 0;
    float bandGr[kMbMaxBands] = {}; // most reduction per band in the last call (meters)

    void reset() { main.reset(); det.reset(); for (auto& g : gr) g = 0; curBands = 0; for (auto& g : bandGr) g = 0; }

    // Static gain computer (dB in -> reduction dB, <= 0), the compressor's soft-knee curve.
    static double reduction (double lvl, double thr, double ratio)
    {
        if (ratio <= 1.0) return 0.0;
        const double over = lvl - thr;
        if (2 * over < -kMbKnee) return 0.0;
        if (2 * std::fabs (over) <= kMbKnee) return (1.0 / ratio - 1.0) * (over + kMbKnee / 2) * (over + kMbKnee / 2) / (2 * kMbKnee);
        return over / ratio - over;
    }
    static double coef (double ms, double rate) { return std::exp (-1.0 / (std::max (ms, 0.01) * 0.001 * rate)); }

    // Audio thread. ring / lw: the Fx's look-ahead delay line (kMaxLat + 1 frames per channel), used when p30 > 0. Returns
    // the most gain reduction of any band in this call (dB, <= 0).
    double process (const float* p, float* L, float* R, int n, double rate, float (*ring)[kMaxLat + 1], int& lw)
    {
        double f[kMbMaxBands - 1];
        const int splits = mbSplits (p, rate, f), bands = splits + 1;
        if (bands != curBands) { main.reset(); det.reset(); for (auto& g : gr) g = 0; curBands = bands; }
        main.design (f, splits, rate);
        const int la = mbLook (p, rate);
        if (la > 0) det.design (f, splits, rate);
        double thr[kMbMaxBands], ratio[kMbMaxBands], ca[kMbMaxBands], cr[kMbMaxBands], gain[kMbMaxBands];
        for (int b = 0; b < bands; ++b)
        {
            const float* q = p + kMbBandBase + kMbParamsPerBand * b;
            thr[b] = clampf (q[0], -60, 0); ratio[b] = clampf (q[1], 1, 20);
            ca[b] = coef (clampf (q[2], 0.1f, 200), rate); cr[b] = coef (clampf (q[3], 5, 2000), rate);
            gain[b] = clampf (q[4], -24, 24);
            bandGr[b] = 0;
        }
        for (int b = bands; b < kMbMaxBands; ++b) bandGr[b] = 0;
        const double out = dbToLin (clampf (p[kMbOutParam], -24, 24));
        const int cap = kMaxLat + 1;
        double worst = 0;
        float bl[kMbMaxBands], br[kMbMaxBands], dl[kMbMaxBands], dr[kMbMaxBands];
        for (int i = 0; i < n; ++i)
        {
            float xl = L[i], xr = R[i];
            if (la > 0)
            {
                det.split (0, xl, splits, dl); det.split (1, xr, splits, dr);
                ring[0][lw] = xl; ring[1][lw] = xr;
                const int rp = (lw + cap - la) % cap;
                xl = ring[0][rp]; xr = ring[1][rp];
                lw = (lw + 1) % cap;
            }
            main.split (0, xl, splits, bl); main.split (1, xr, splits, br);
            const float* kl = la > 0 ? dl : bl;
            const float* kr = la > 0 ? dr : br;
            double yl = 0, yr = 0;
            for (int b = 0; b < bands; ++b)
            {
                const double lvl = linToDb (std::max (std::fabs (kl[b]), std::fabs (kr[b])));
                const double target = reduction (lvl, thr[b], ratio[b]);
                const double c = target < gr[b] ? ca[b] : cr[b];
                gr[b] = flushD (c * gr[b] + (1 - c) * target);
                bandGr[b] = std::min (bandGr[b], (float) gr[b]);
                worst = std::min (worst, gr[b]);
                const double g = gr[b] == 0.0 && gain[b] == 0.0 ? 1.0 : dbToLin (gr[b] + gain[b]);
                yl += g * bl[b]; yr += g * br[b];
            }
            L[i] = (float) (yl * out); R[i] = (float) (yr * out);
        }
        return worst;
    }
};
} // namespace mmdsp
