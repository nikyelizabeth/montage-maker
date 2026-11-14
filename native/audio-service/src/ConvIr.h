// Impulse responses for the built-in convolution reverb: the built-in set (made here by our own code, so licence-clean and
// identical on every machine) and the decay-trim step every IR goes through. Header only, standard C++17, no JUCE.
// Control thread only (allocates). Deterministic: a fixed xorshift seed per IR and channel, double-precision envelopes.
#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace mmconv
{
// Built-in IR index (convolution reverb p0). Append-only like the effect ids: a saved project names one by index.
enum class BuiltinIr : int { SmallRoom = 0, StudioRoom = 1, ConcertHall = 2, Cathedral = 3, Plate = 4, Spring = 5 };
constexpr int kBuiltinIrCount = 6;

struct IrData
{
    int channels = 0;                 // 1, 2 or 4
    std::vector<float> ch[4];         // samples per channel, all the same length
    int length() const { return channels > 0 ? (int) ch[0].size() : 0; }
};

namespace detail
{
struct Rng
{
    uint32_t s;
    explicit Rng (uint32_t seed) : s (seed ? seed : 0x9e3779b9u) {}
    double next() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (double) s / 2147483648.0 - 1.0; } // [-1, 1)
};

struct Recipe
{
    double rt60;        // s, low band
    double hfRatio;     // high band RT60 = rt60 * hfRatio
    double split;       // Hz, low / high band split
    double earlyEnd;    // s, early reflections spread over [2 ms, earlyEnd]
    int earlyTaps;      // 0 = none (plate, spring)
    double lateOnset;   // s, the late tail fades in over this time
    double lowCut;      // Hz, 0 = none
    double highCut;     // Hz, 0 = none
};

inline Recipe recipe (int index)
{
    switch ((BuiltinIr) index)
    {
        case BuiltinIr::SmallRoom:   return { 0.45, 0.55, 2500, 0.025, 10, 0.012, 60, 12000 };
        case BuiltinIr::StudioRoom:  return { 0.9, 0.5, 2000, 0.045, 14, 0.020, 50, 14000 };
        case BuiltinIr::ConcertHall: return { 2.6, 0.45, 1800, 0.090, 18, 0.045, 30, 14000 };
        case BuiltinIr::Cathedral:   return { 6.0, 0.35, 1500, 0.140, 22, 0.080, 25, 11000 };
        case BuiltinIr::Plate:       return { 2.0, 0.8, 3000, 0.0, 0, 0.002, 120, 16000 };
        case BuiltinIr::Spring:      return { 1.8, 0.5, 2500, 0.0, 0, 0.0, 150, 5000 };
    }
    return { 1.0, 0.5, 2000, 0.03, 10, 0.02, 40, 14000 };
}

// One-pole low-pass coefficient for `hz` at `rate`.
inline double onePole (double hz, double rate) { return std::exp (-6.283185307179586 * hz / rate); }

// Second-order Butterworth high-/low-pass run in place (double state).
inline void butter (std::vector<float>& x, double hz, double rate, bool high)
{
    if (hz <= 0 || hz >= 0.45 * rate) return;
    const double w = 6.283185307179586 * hz / rate, c = std::cos (w), s = std::sin (w), q = 0.7071067811865476;
    const double al = s / (2 * q), a0 = 1 + al;
    const double b0 = (high ? (1 + c) / 2 : (1 - c) / 2) / a0, b1 = (high ? -(1 + c) : (1 - c)) / a0, b2 = b0;
    const double a1 = -2 * c / a0, a2 = (1 - al) / a0;
    double z1 = 0, z2 = 0;
    for (auto& v : x)
    {
        const double in = v, y = b0 * in + z1;
        z1 = b1 * in - a1 * y + z2;
        z2 = b2 * in - a2 * y;
        v = (float) y;
    }
}

// Spring: a train of echoes (the spring's round trips) smeared by a cascade of first-order all-passes, which gives the
// falling "chirp" of a spring tank.
inline void springChannel (std::vector<float>& out, double rate, uint32_t seed, const Recipe& r)
{
    Rng rng (seed);
    const double trip = 0.031 + 0.004 * (seed & 1);           // s between echoes, slightly different per side
    const double g = std::pow (10.0, -3.0 * trip / r.rt60);  // per-trip gain for the RT60
    double amp = 1.0;
    for (double t = 0.0005; t < (double) out.size() / rate; t += trip, amp *= g)
    {
        const int i = (int) std::lround (t * rate);
        if (i < (int) out.size()) out[(size_t) i] += (float) (amp * (0.8 + 0.2 * rng.next()));
    }
    for (int stage = 0; stage < 64; ++stage)
    {
        const double a = 0.62;
        double x1 = 0, y1 = 0;
        for (auto& v : out) { const double y = -a * v + x1 + a * y1; x1 = v; y1 = y; v = (float) y; }
    }
    // a little diffuse noise under the echoes so the tail is not purely tonal
    const double k = onePole (r.split, rate);
    double lp = 0;
    for (size_t i = 0; i < out.size(); ++i)
    {
        const double t = (double) i / rate;
        lp = (1 - k) * rng.next() + k * lp;
        out[i] += (float) (0.15 * lp * std::exp (-6.907755278982137 * t / r.rt60));
    }
}

inline void roomChannel (std::vector<float>& out, double rate, uint32_t seed, const Recipe& r)
{
    Rng rng (seed);
    const double k = onePole (r.split, rate);
    const double dl = -6.907755278982137 / r.rt60, dh = -6.907755278982137 / (r.rt60 * r.hfRatio); // ln(1e-3) per s
    double lp = 0;
    for (size_t i = 0; i < out.size(); ++i)
    {
        const double t = (double) i / rate;
        const double n = rng.next();
        lp = (1 - k) * n + k * lp;
        const double hi = n - lp;
        const double onset = r.lateOnset > 0 ? std::min (1.0, t / r.lateOnset) : 1.0;
        out[i] = (float) (onset * (lp * std::exp (dl * t) + hi * std::exp (dh * t)));
    }
    if (r.earlyTaps > 0)
    {
        // early reflections: sparse taps, louder and earlier first, alternating sign, a different pattern per side
        for (int e = 0; e < r.earlyTaps; ++e)
        {
            const double frac = (e + 0.5 + 0.4 * rng.next()) / r.earlyTaps;
            const double t = 0.002 + frac * (r.earlyEnd - 0.002);
            const int i = (int) std::lround (t * rate);
            const double a = (e % 2 == 0 ? 1.0 : -1.0) * 2.5 * std::exp (-3.0 * frac);
            if (i < (int) out.size()) out[(size_t) i] += (float) a;
        }
    }
}
} // namespace detail

// Control thread. Builds built-in IR `index` (0..kBuiltinIrCount-1) at `rate`: stereo, each channel scaled to an energy of
// 0.5 (a full-scale noise input comes out about 3 dB quieter as the wet signal). Unknown index = the studio room.
inline IrData builtinIr (int index, double rate)
{
    if (index < 0 || index >= kBuiltinIrCount) index = (int) BuiltinIr::StudioRoom;
    const detail::Recipe r = detail::recipe (index);
    const double seconds = std::min (12.0, r.rt60 * 1.15 + r.earlyEnd + 0.05);
    const int len = std::max (16, (int) std::lround (seconds * rate));
    IrData ir;
    ir.channels = 2;
    for (int c = 0; c < 2; ++c)
    {
        auto& v = ir.ch[c];
        v.assign ((size_t) len, 0.0f);
        const uint32_t seed = 0x5eed0000u + (uint32_t) index * 16u + (uint32_t) c;
        if ((BuiltinIr) index == BuiltinIr::Spring) detail::springChannel (v, rate, seed, r);
        else detail::roomChannel (v, rate, seed, r);
        detail::butter (v, r.lowCut, rate, true);
        detail::butter (v, r.highCut, rate, false);
        double e = 0;
        for (float s : v) e += (double) s * s;
        const double g = e > 0 ? std::sqrt (0.5 / e) : 0.0;
        for (auto& s : v) s = (float) (s * g);
    }
    return ir;
}

// Control thread. Decay trim: keeps `percent` (10..100) of the IR and fades the last 20 % of what is kept out with a
// raised cosine, so a shortened IR ends without a step. 100 = unchanged.
inline void trimIr (IrData& ir, double percent)
{
    if (ir.channels <= 0) return;
    percent = std::clamp (percent, 10.0, 100.0);
    if (percent >= 100.0) return;
    const int len = ir.length();
    const int keep = std::max (1, (int) std::lround (len * percent / 100.0));
    const int fade = std::max (1, keep / 5);
    for (int c = 0; c < ir.channels; ++c)
    {
        auto& v = ir.ch[c];
        v.resize ((size_t) keep);
        for (int i = 0; i < fade; ++i)
        {
            const double x = (double) (i + 1) / fade; // 0 -> 1 across the fade
            v[(size_t) (keep - fade + i)] *= (float) (0.5 * (1.0 + std::cos (3.141592653589793 * x)));
        }
    }
}
} // namespace mmconv
