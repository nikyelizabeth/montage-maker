// Built-in parametric EQ (insert type `parametricEq`, native id 9): 6 bands (off / bell / low shelf / high shelf / notch),
// a high-pass and a low-pass (off or 6/12/18/24/36/48 dB/oct Butterworth) and an output gain.
// Own code; the band filters are the RBJ "Audio EQ Cookbook" biquads (public-domain formulas, Bq in Dsp.h), run in double
// precision. Included from Dsp.h only (uses Bq, clampf and dbToLin from there).
//
// Parameter layout (p[], mirrors INSERT_PARAMS.parametricEq in src/shared/audioInserts.ts):
//   band b = 0..5 at 4b: shape (0 off, 1 bell, 2 low shelf, 3 high shelf, 4 notch), frequency Hz 20..20000,
//                        gain dB -24..24 (ignored by notch), Q 0.1..18
//   24 high-pass slope dB/oct (0 = off, 6, 12, 18, 24, 36, 48), 25 high-pass frequency Hz 10..22000,
//   26 low-pass slope (same values), 27 low-pass frequency Hz 10..22000, 28 output gain dB -24..24.
//   29 stereo mode (appended): 0 stereo, 1 mid only, 2 side only. Fx (Dsp.h) encodes mid/side around process() and passes
//      the channel mask; this class only filters the channels it is told to.
//
// Smoothing: the work is cut into 16-frame sub-blocks counted from the last reset (not from the block start), so for constant
// parameters the output does not depend on the host block size (offline render = real time, bit for bit). A parameter change
// is picked up at the next process() call, so under automation a glide may start up to one host block later in real time. Frequency and Q glide in log2 and gain in dB, linearly over 20 ms of sub-blocks,
// with the coefficients recomputed at each sub-block boundary while a value moves. Switching a band's shape (or on/off), or
// a filter's slope, fades that section to dry over 10 ms, swaps it with a clean state, then fades back in over 10 ms, because
// two different filter structures cannot be interpolated without a click. A flat section (gain 0, coefficients the identity)
// whose state has decayed is skipped, so "everything off" is a bit-exact passthrough.
#pragma once

namespace mmdsp
{
constexpr int kPeqBands = 6;
constexpr int kPeqHp = 24, kPeqLp = 26, kPeqOut = 28;
constexpr int kPeqParams = 29;
constexpr int kPeqSub = 16;            // frames per smoothing step
constexpr int kPeqMaxStages = 4;       // biquads per 48 dB/oct filter (plus one first-order stage for odd orders)

// Nearest allowed filter slope in dB/oct (0 = off). Values arrive validated; this only guards the audio thread.
inline int peqSlope (float v)
{
    static const int allowed[] = { 0, 6, 12, 18, 24, 36, 48 };
    int best = 0;
    for (int a : allowed) if (std::fabs (v - (float) a) < std::fabs (v - (float) best)) best = a;
    return best;
}

class ParametricEq
{
public:
    // Any thread while the processor is not running (Fx::reset): clears every filter state; the next process() starts at the
    // targets without a glide.
    void reset()
    {
        fresh = true;
        subPos = 0;
        for (auto& b : band) { b.bq.reset(); b.live = false; }
        for (auto& f : pass) for (auto& s : f.st) s.reset();
    }

    // Audio thread, RT-safe (no locks, allocation or logging): processes n frames of L/R in place with parameters p[].
    // doL / doR: which channels are filtered (mid/side mode passes mid in L and side in R and filters only one of them);
    // a channel left out is not touched at all.
    void process (const float* p, float* L, float* R, int n, double rate, bool doL = true, bool doR = true)
    {
        useL = doL; useR = doR;
        if (rate != curRate) { curRate = rate; fresh = true; }
        rampSub = std::max (1, (int) std::lround (0.020 * rate / kPeqSub));
        fadeSub = std::max (1, (int) std::lround (0.010 * rate / kPeqSub));
        setTargets (p);
        if (fresh) snapAll();
        fresh = false;
        int off = 0;
        while (off < n)
        {
            if (subPos == 0) step();
            const int m = std::min (n - off, kPeqSub - subPos);
            for (auto& b : band) runBand (b, L + off, R + off, m);
            for (auto& f : pass) runPass (f, L + off, R + off, m);
            runOut (L + off, R + off, m);
            subPos = (subPos + m) % kPeqSub;
            off += m;
        }
    }

private:
    // One value that glides linearly to its target over rampSub sub-blocks.
    struct Glide
    {
        double cur = 0, tgt = 0, delta = 0;
        int steps = 0;
        void aim (double t, int sub) { if (t == tgt) return; tgt = t; steps = sub; delta = (tgt - cur) / sub; }
        void snap() { cur = tgt; steps = 0; delta = 0; }
        bool advance() { if (steps <= 0) return false; cur = --steps == 0 ? tgt : cur + delta; return true; }
    };
    // Fade of a section between dry (0) and fully processed (1); a0 at the sub-block start, a1 at its end.
    struct Fade
    {
        float a0 = 0, a1 = 0;
        void advance (float target, int sub)
        {
            a0 = a1;
            const float d = 1.0f / (float) sub;
            a1 = target > a1 ? std::min (target, a1 + d) : std::max (target, a1 - d);
        }
        void set (float v) { a0 = a1 = v; }
    };
    struct Band
    {
        Bq bq;
        int shape = 0, want = 0;     // running shape, requested shape
        Glide f, g, q;               // log2 Hz, dB, log2 Q
        Fade amt;
        bool flat = true;            // coefficients are the identity (gain 0 on a bell/shelf)
        bool live = false;           // the filter state may be non-zero
    };
    struct Pass
    {
        bool high = false;
        int slope = 0, want = 0;
        Glide f;
        Fade amt;
        Bq st[kPeqMaxStages + 1];    // [0] first-order stage (odd orders), [1..] biquads
        int stages = 0;
        bool odd = false;
    };

    Band band[kPeqBands];
    Pass pass[2] { makePass (true), makePass (false) };
    Glide out;                       // dB
    float raw[kPeqParams] = {};      // the parameters of the last call, as received
    float outLin0 = 1.0f, outLin1 = 1.0f;
    double curRate = 0;
    int subPos = 0, rampSub = 60, fadeSub = 30;
    bool fresh = true;
    bool useL = true, useR = true;   // channels this call filters

    void run2 (Bq& b, float* L, float* R, int m) { if (useL) b.run (0, L, m); if (useR) b.run (1, R, m); }

    static Pass makePass (bool high) { Pass x; x.high = high; return x; }

    void setTargets (const float* p)
    {
        // most calls carry the same values: skip the log2 work unless a raw parameter changed (or after a reset/rate change)
        if (! fresh && std::memcmp (p, raw, sizeof (raw)) == 0) return;
        std::memcpy (raw, p, sizeof (raw));
        for (int b = 0; b < kPeqBands; ++b)
        {
            auto& s = band[b];
            const float* v = p + 4 * b;
            const int shape = (int) std::lround (clampf (v[0], 0, 4));
            s.want = shape;
            s.f.aim (std::log2 ((double) clampf (v[1], 20, 20000)), rampSub);
            s.g.aim ((double) clampf (v[2], -24, 24), rampSub);
            s.q.aim (std::log2 ((double) clampf (v[3], 0.1f, 18)), rampSub);
        }
        for (int k = 0; k < 2; ++k)
        {
            const int at = k == 0 ? kPeqHp : kPeqLp;
            pass[k].want = peqSlope (p[at]);
            pass[k].f.aim (std::log2 ((double) clampf (p[at + 1], 10, 22000)), rampSub);
        }
        out.aim ((double) clampf (p[kPeqOut], -24, 24), rampSub);
    }

    // Jumps every section to its target (first block after a reset or a sample-rate change).
    void snapAll()
    {
        for (auto& s : band)
        {
            s.shape = s.want; s.f.snap(); s.g.snap(); s.q.snap();
            s.amt.set (s.shape != 0 ? 1.0f : 0.0f);
            s.bq.reset(); s.live = false;
            bandCoefs (s);
        }
        for (auto& f : pass)
        {
            f.slope = f.want; f.f.snap();
            f.amt.set (f.slope != 0 ? 1.0f : 0.0f);
            for (auto& st : f.st) st.reset();
            passCoefs (f);
        }
        out.snap();
        outLin0 = outLin1 = (float) dbToLin (out.cur);
    }

    // One sub-block boundary: advances fades and glides, recomputes coefficients that moved.
    void step()
    {
        for (auto& s : band)
        {
            if (s.shape != s.want && s.amt.a1 == 0.0f)
            {
                // faded out: switch to the new shape on a clean state, at the target values
                s.shape = s.want; s.f.snap(); s.g.snap(); s.q.snap();
                s.bq.reset(); s.live = false;
                bandCoefs (s);
            }
            s.amt.advance (s.shape == s.want && s.shape != 0 ? 1.0f : 0.0f, fadeSub);
            if (s.amt.a0 == 0.0f && s.amt.a1 == 0.0f)
            {
                // silent section: take new values at once (nothing to glide on)
                if (s.f.steps > 0 || s.g.steps > 0 || s.q.steps > 0) { s.f.snap(); s.g.snap(); s.q.snap(); bandCoefs (s); }
                continue;
            }
            const bool moved = s.f.advance() | s.g.advance() | s.q.advance();
            if (moved) bandCoefs (s);
        }
        for (auto& f : pass)
        {
            if (f.slope != f.want && f.amt.a1 == 0.0f)
            {
                f.slope = f.want; f.f.snap();
                for (auto& st : f.st) st.reset();
                passCoefs (f);
            }
            f.amt.advance (f.slope == f.want && f.slope != 0 ? 1.0f : 0.0f, fadeSub);
            if (f.amt.a0 == 0.0f && f.amt.a1 == 0.0f)
            {
                if (f.f.steps > 0) { f.f.snap(); passCoefs (f); }
                continue;
            }
            if (f.f.advance()) passCoefs (f);
        }
        outLin0 = outLin1;
        if (out.advance()) outLin1 = (float) dbToLin (out.cur);
    }

    void bandCoefs (Band& s)
    {
        const double f = std::exp2 (s.f.cur), q = std::exp2 (s.q.cur), g = s.g.cur;
        switch (s.shape)
        {
            case 1: s.bq.peak (f, g, q, curRate); break;
            case 2: s.bq.lowShelf (f, g, q, curRate); break;
            case 3: s.bq.highShelf (f, g, q, curRate); break;
            case 4: notch (s.bq, f, q, curRate); break;
            default: break;
        }
        s.flat = s.shape >= 1 && s.shape <= 3 && g == 0.0;
    }

    static void notch (Bq& b, double f, double q, double rate)
    {
        const double w = Bq::w0 (f, rate), c = std::cos (w), al = std::sin (w) / (2.0 * std::max (q, 0.05));
        b.set (1, -2 * c, 1, 1 + al, -2 * c, 1 - al);
    }

    // Butterworth of order slope / 6: one first-order stage for odd orders, then order / 2 biquads.
    void passCoefs (Pass& x)
    {
        const int order = x.slope / 6;
        x.odd = (order % 2) == 1;
        x.stages = order / 2;
        if (order == 0) return;
        const double fc = std::exp2 (x.f.cur);
        if (x.odd)
        {
            const double K = std::tan (0.5 * Bq::w0 (fc, curRate));
            if (x.high) x.st[0].set (1, -1, 0, 1 + K, K - 1, 0);
            else x.st[0].set (K, K, 0, 1 + K, K - 1, 0);
        }
        for (int i = 0; i < x.stages; ++i)
        {
            // pole pair angles from the negative real axis: (2i+1)pi/2N for even N, (i+1)pi/N for odd N
            const double phi = x.odd ? (i + 1) * 3.14159265358979323846 / order : (2.0 * i + 1.0) * 3.14159265358979323846 / (2.0 * order);
            const double q = 1.0 / (2.0 * std::cos (phi));
            if (x.high) x.st[i + 1].highPass (fc, q, curRate); else x.st[i + 1].lowPass (fc, q, curRate);
        }
    }

    static bool stateQuiet (const Bq& b)
    {
        return std::fabs (b.z1[0]) < 1.0e-12 && std::fabs (b.z1[1]) < 1.0e-12 && std::fabs (b.z2[0]) < 1.0e-12 && std::fabs (b.z2[1]) < 1.0e-12;
    }

    // Blends a processed segment with the dry input by the section's fade (only while it is between 0 and 1).
    void blend (const Fade& a, const float* dl, const float* dr, float* L, float* R, int m) const
    {
        const float span = a.a1 - a.a0;
        for (int i = 0; i < m; ++i)
        {
            const float w = a.a0 + span * (float) (subPos + i + 1) / (float) kPeqSub;
            if (useL) L[i] = dl[i] + (L[i] - dl[i]) * w;
            if (useR) R[i] = dr[i] + (R[i] - dr[i]) * w;
        }
    }

    void runBand (Band& s, float* L, float* R, int m)
    {
        if (s.shape == 0 || (s.amt.a0 == 0.0f && s.amt.a1 == 0.0f)) return;
        const bool full = s.amt.a0 == 1.0f && s.amt.a1 == 1.0f;
        if (full && s.flat && s.g.steps == 0)
        {
            // identity coefficients: once the tail has died the band is skipped (bit-exact passthrough)
            if (! s.live) return;
            if (stateQuiet (s.bq)) { s.bq.reset(); s.live = false; return; }
        }
        s.live = true;
        if (full) { run2 (s.bq, L, R, m); return; }
        float dl[kPeqSub], dr[kPeqSub];
        std::memcpy (dl, L, sizeof (float) * (size_t) m); std::memcpy (dr, R, sizeof (float) * (size_t) m);
        run2 (s.bq, L, R, m);
        blend (s.amt, dl, dr, L, R, m);
    }

    void runPass (Pass& x, float* L, float* R, int m)
    {
        if (x.slope == 0 || (x.amt.a0 == 0.0f && x.amt.a1 == 0.0f)) return;
        const bool full = x.amt.a0 == 1.0f && x.amt.a1 == 1.0f;
        float dl[kPeqSub], dr[kPeqSub];
        if (! full) { std::memcpy (dl, L, sizeof (float) * (size_t) m); std::memcpy (dr, R, sizeof (float) * (size_t) m); }
        if (x.odd) run2 (x.st[0], L, R, m);
        for (int i = 1; i <= x.stages; ++i) run2 (x.st[i], L, R, m);
        if (! full) blend (x.amt, dl, dr, L, R, m);
    }

    void runOut (float* L, float* R, int m)
    {
        if (outLin0 == 1.0f && outLin1 == 1.0f) return;
        const float span = outLin1 - outLin0;
        for (int i = 0; i < m; ++i)
        {
            const float g = outLin0 + span * (float) (subPos + i + 1) / (float) kPeqSub;
            if (useL) L[i] *= g;
            if (useR) R[i] *= g;
        }
    }
};
} // namespace mmdsp
