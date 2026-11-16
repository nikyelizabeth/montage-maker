// Oversampling cascade for nonlinear built-in processors (ME-4): 1x, 2x, 4x or 8x around a per-sample function, with a
// latency that is a whole number of base-rate frames so PDC compensates it exactly.
//
// Included by Dsp.h after HalfBand2x / halfBands(); not a standalone header.
//
// Stages (each a Kaiser half-band, HalfBand2x):
//   A  base -> 2x   K = kHbA (21)   up + down = 2 kHbA + 1 base frames
//   B  2x   -> 4x   K = kHbB (6)    up + down = 2 kHbB + 1 2x frames, plus one 2x-frame hold  -> kHbB + 1 base frames
//   C  4x   -> 8x   K = kHbC (5)    up + down = 2 kHbC + 1 4x frames, plus one 4x-frame hold  -> kHbC + 1 2x frames
// The holds round each inner stage to whole frames of the rate around it. With C inside B the B level is
// 2 kHbB + 2 + kHbC + 1 2x frames, which is even (whole base frames) because kHbC is odd.
// Stage C only has to reject images above 0.445 fs8 (stage B already band-limits to ~0.11 fs4), so a short filter suffices.
// Latencies (base frames): 1x 0, 2x 43, 4x 50, 8x 53.
//
// The 2x and 4x paths are the exact float operations the saturation used before 8x existed, so 2x / 4x output is unchanged.
#pragma once

namespace mmdsp
{
// kHbA / kHbB / kHbC, oversampleFactorFrom and oversampleLatency live in Dsp.h next to latencyFor (PDC needs them before
// this header can be included).
static_assert (kHbC % 2 == 1, "stage C must round to whole base frames (see the comment above)");
static_assert (oversampleLatency (2) == 43 && oversampleLatency (4) == 50 && oversampleLatency (8) == 53, "oversampling latency table");

struct HalfBandC
{
    double c[2 * kHbC + 2];
    HalfBandC() { designHalfBand (kHbC, 11.2, c); }
};
// Control thread first (Oversampler's constructor), the audio thread only reads it afterwards.
inline const HalfBandC& halfBandC() { static const HalfBandC h; return h; }

// One channel of the cascade. Audio thread: no allocation, no locks, fixed state. A factor change must be followed by
// clear() (the owner does that when its parameters change the latency), otherwise the old stage histories leak in.
struct Oversampler
{
    HalfBand2x<kHbA> a;
    HalfBand2x<kHbB> b;
    HalfBand2x<kHbC> c;
    float hold2x = 0, hold4x = 0;

    Oversampler() { (void) halfBands(); (void) halfBandC(); }
    void clear() { a.clear(); b.clear(); c.clear(); hold2x = hold4x = 0; }

    // One base-rate sample through `fn` at `factor` x the rate. `fn` is called factor times per sample, in time order.
    template <typename F>
    float run (float x, int factor, F&& fn)
    {
        if (factor <= 1) return fn (x);
        const HalfBands& hb = halfBands();
        float s2[2];
        a.up (x, hb.a, s2[0], s2[1]);
        for (int s = 0; s < 2; ++s)
        {
            if (factor == 2) { s2[s] = fn (s2[s]); continue; }
            float s4[2];
            b.up (s2[s], hb.b, s4[0], s4[1]);
            if (factor == 4) { s4[0] = fn (s4[0]); s4[1] = fn (s4[1]); }
            else
            {
                const double* hc = halfBandC().c;
                for (int t = 0; t < 2; ++t)
                {
                    float s8[2];
                    c.up (s4[t], hc, s8[0], s8[1]);
                    const float y0 = fn (s8[0]), y1 = fn (s8[1]); // time order (argument order is unspecified)
                    const float e = c.down (y0, y1, hc);
                    s4[t] = hold4x; hold4x = e;
                }
            }
            const float d = b.down (s4[0], s4[1], hb.b);
            s2[s] = hold2x; hold2x = d;
        }
        return a.down (s2[0], s2[1], hb.a);
    }
};
} // namespace mmdsp
