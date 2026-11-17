// Surround panner kernel (R12b): the native twin of src/shared/music/surroundPan.ts `surroundPanMatrix`, plus a per-segment
// linear gain ramp. Header-only, plain C++17, no JUCE.
//
// Threads: every function here is real-time safe and may run on the audio thread or a graph worker: no allocation, no locks,
// no I/O, fixed-size arrays only (computeMatrix costs a few sin/cos/sqrt per speaker). State lives in the caller's slot state.
//
// Gain law (identical to the TS reference, which is the source of truth; the parity test compares a fixture table written from
// it within 1e-6): pairwise constant-power panning on the ear ring and the height ring (rings sorted by ascending azimuth,
// wrapping across +-180), elevation moves power ear -> height by cos/sin, spread blends towards an even spread with power kept at
// 1, LFE send added outside the power sum (split over the inputs of a stereo source), a stereo source's inputs sit at
// azimuth +- width/2. Azimuth in degrees, 0 = front, positive = left. Nominal speaker angles; generic layout names only.
//
// Matrix layout: destination-major, gains[to * sourceCount + from], like BusConversion.
#pragma once

#include <cmath>
#include <cstdint>
#include <cstring>

namespace mmsurround
{
constexpr int kMaxCh = 12;   // 7.1.4
constexpr int kMaxSources = 2;
constexpr int kMaxGains = kMaxCh * kMaxSources;

// Graph value of the master format. 0 = stereo: no panner runs and nothing here is touched.
enum class Format : uint8_t { Stereo = 0, LCR = 1, S51 = 2, S71 = 3, S714 = 4 };

struct RingSpeaker { int index; double azimuth; };

struct Layout
{
    int channels;
    int earCount;
    RingSpeaker ear[8];
    int heightCount;
    RingSpeaker height[4];
    int lfe; // -1 = none
};

// Channel order as busFormat.ts: lcr L R C | 5.1 L R C LFE Ls Rs | 7.1 L R C LFE Lss Rss Lrs Rrs | 7.1.4 7.1 + Ltf Rtf Ltb Rtb.
// Rings are listed sorted by ascending azimuth (the reference sorts them the same way).
inline const Layout* layoutOf (Format f) noexcept
{
    static const Layout lcr  { 3, 3, { { 1, -30 }, { 2, 0 }, { 0, 30 } }, 0, {}, -1 };
    static const Layout s51  { 6, 5, { { 5, -110 }, { 1, -30 }, { 2, 0 }, { 0, 30 }, { 4, 110 } }, 0, {}, 3 };
    static const Layout s71  { 8, 7, { { 7, -150 }, { 5, -90 }, { 1, -30 }, { 2, 0 }, { 0, 30 }, { 4, 90 }, { 6, 150 } }, 0, {}, 3 };
    static const Layout s714 { 12, 7, { { 7, -150 }, { 5, -90 }, { 1, -30 }, { 2, 0 }, { 0, 30 }, { 4, 90 }, { 6, 150 } },
                               4, { { 11, -135 }, { 9, -45 }, { 8, 45 }, { 10, 135 } }, 3 };
    switch (f)
    {
        case Format::LCR: return &lcr;
        case Format::S51: return &s51;
        case Format::S71: return &s71;
        case Format::S714: return &s714;
        default: return nullptr;
    }
}

inline int channelCount (Format f) noexcept { const Layout* l = layoutOf (f); return l != nullptr ? l->channels : 2; }

// Panner settings in their natural units (see SurroundPan in surroundPan.ts).
struct Pan
{
    double azimuth = 0.0;   // degrees -180..180
    double elevation = 0.0; // degrees 0..90
    double spread = 0.0;    // 0..1
    double width = 60.0;    // degrees 0..180 (stereo sources only)
    double lfe = 0.0;       // linear 0..1
};

namespace detail
{
    constexpr double kPi = 3.14159265358979323846;
    inline double clampOr (double v, double lo, double hi, double fallback) noexcept
    {
        if (! std::isfinite (v)) return fallback;
        return v < lo ? lo : (v > hi ? hi : v);
    }
    // Same as the reference's wrap360: JS `%` keeps the dividend's sign, like fmod.
    inline double wrap360 (double d) noexcept { const double x = std::fmod (d, 360.0); return x < 0.0 ? x + 360.0 : x; }

    inline void ringPoint (const RingSpeaker* ring, int n, double azimuth, double w, double* out) noexcept
    {
        if (n == 0 || w == 0.0) return;
        if (n == 1) { out[ring[0].index] += w; return; }
        for (int i = 0; i < n; ++i)
        {
            const RingSpeaker& a = ring[i];
            const RingSpeaker& b = ring[(i + 1) % n];
            double arc = b.azimuth - a.azimuth;
            if (i == n - 1) { arc = wrap360 (b.azimuth - a.azimuth); if (arc == 0.0) arc = 360.0; }
            const double off = wrap360 (azimuth - a.azimuth);
            if (off <= arc)
            {
                const double t = arc == 0.0 ? 0.0 : off / arc;
                out[a.index] += w * std::cos (t * kPi / 2.0);
                out[b.index] += w * std::sin (t * kPi / 2.0);
                return;
            }
        }
    }

    inline void sourceGains (const Layout& L, double azimuth, const Pan& p, double* out) noexcept
    {
        double point[kMaxCh] {};
        const bool hasHeight = L.heightCount > 0;
        const double hw = hasHeight ? std::sin (p.elevation / 90.0 * kPi / 2.0) : 0.0;
        const double ew = hasHeight ? std::cos (p.elevation / 90.0 * kPi / 2.0) : 1.0;
        ringPoint (L.ear, L.earCount, azimuth, ew, point);
        ringPoint (L.height, L.heightCount, azimuth, hw, point);
        const double s = p.spread;
        auto spreadRing = [&] (const RingSpeaker* ring, int n, double w)
        {
            const double even = n > 0 ? (w * w) / (double) n : 0.0;
            for (int k = 0; k < n; ++k)
            {
                const int idx = ring[k].index;
                out[idx] = std::sqrt ((1.0 - s) * point[idx] * point[idx] + s * even);
            }
        };
        spreadRing (L.ear, L.earCount, ew);
        spreadRing (L.height, L.heightCount, hw);
    }
}

// Out-of-range or non-finite settings are clamped (non-finite -> the default), so one bad value can never poison the ramp state.
inline Pan sanitize (const Pan& p) noexcept
{
    Pan o;
    o.azimuth = detail::clampOr (p.azimuth, -180.0, 180.0, 0.0);
    o.elevation = detail::clampOr (p.elevation, 0.0, 90.0, 0.0);
    o.spread = detail::clampOr (p.spread, 0.0, 1.0, 0.0);
    o.width = detail::clampOr (p.width, 0.0, 180.0, 60.0);
    o.lfe = detail::clampOr (p.lfe, 0.0, 1.0, 0.0);
    return o;
}

// Lane value 0..1 -> parameter (surroundPanFromNorm). param: 0 azimuth, 1 elevation, 2 spread, 3 width, 4 lfe. NaN reads as 0.
inline double fromNorm (int param, double n) noexcept
{
    static const double lo[5] = { -180.0, 0.0, 0.0, 0.0, 0.0 };
    static const double hi[5] = { 180.0, 90.0, 1.0, 180.0, 1.0 };
    if (param < 0 || param > 4) return 0.0;
    const double c = detail::clampOr (n, 0.0, 1.0, 0.0);
    return lo[param] + (hi[param] - lo[param]) * c;
}

// Writes the dense matrix (destCount x sourceCount, destination-major) into `gains` (kMaxGains doubles; unused tail zeroed).
// Returns destCount, or 0 for Stereo / an unknown format / a bad source count (gains then all 0).
inline int computeMatrix (Format f, const Pan& pan, int sourceCount, double* gains) noexcept
{
    for (int i = 0; i < kMaxGains; ++i) gains[i] = 0.0;
    const Layout* L = layoutOf (f);
    if (L == nullptr || (sourceCount != 1 && sourceCount != 2)) return 0;
    const Pan p = sanitize (pan);
    for (int from = 0; from < sourceCount; ++from)
    {
        double col[kMaxCh] {};
        const double az = sourceCount == 1 ? p.azimuth : p.azimuth + (from == 0 ? 1.0 : -1.0) * p.width / 2.0;
        detail::sourceGains (*L, az, p, col);
        if (L->lfe >= 0) col[L->lfe] = p.lfe / (double) sourceCount;
        for (int to = 0; to < L->channels; ++to)
            gains[to * sourceCount + from] = std::isfinite (col[to]) ? col[to] : 0.0;
    }
    return L->channels;
}

// Per-track ramp state (lives in the engine's per-slot state, so a crossfade's state copy advances a discarded copy).
// One segment: begin() fixes the from/to gains, addTerm() may be called for several terms of the same track (each gets the
// same per-sample gains; nothing advances), end() makes `to` current. snap() jumps (graph swap, format change, transport stop).
struct Ramp
{
    float cur[kMaxGains] {};
    float from[kMaxGains] {};
    float to[kMaxGains] {};
    int destCount = 0;
    int sourceCount = 0;
    bool primed = false;

    void snap (const double* target, int dests, int sources) noexcept
    {
        for (int i = 0; i < kMaxGains; ++i) cur[i] = from[i] = to[i] = (float) target[i];
        destCount = dests; sourceCount = sources; primed = true;
    }

    void begin (const double* target, int dests, int sources) noexcept
    {
        if (! primed || dests != destCount || sources != sourceCount) { snap (target, dests, sources); return; }
        for (int i = 0; i < kMaxGains; ++i) { from[i] = cur[i]; to[i] = (float) target[i]; }
    }

    // Adds one stereo (sources = 2: inL, inR) or mono (sources = 1: inL) term of n frames into the planar wide accumulator
    // acc[to][i]. Gain of frame i = from + (to - from) * (i + 1) / n: the last frame reaches the target exactly.
    // float = post-fader blocks, double = the engine's delayed / insert-path master terms. inR may be null for a mono source.
    void addTerm (const float* inL, const float* inR, double* const* acc, int n) const noexcept { addTermT (inL, inR, acc, n); }
    void addTerm (const double* inL, const double* inR, double* const* acc, int n) const noexcept { addTermT (inL, inR, acc, n); }

    template <typename T>
    void addTermT (const T* inL, const T* inR, double* const* acc, int n) const noexcept
    {
        if (n <= 0 || destCount <= 0) return;
        const double inv = 1.0 / (double) n;
        for (int d = 0; d < destCount; ++d)
        {
            double* out = acc[d];
            for (int s = 0; s < sourceCount; ++s)
            {
                const int k = d * sourceCount + s;
                const double g0 = from[k], g1 = to[k];
                const T* in = s == 0 ? inL : inR;
                if (g0 == 0.0 && g1 == 0.0) continue;
                if (g0 == g1) { for (int i = 0; i < n; ++i) out[i] += (double) in[i] * g0; continue; }
                const double dg = (g1 - g0) * inv;
                for (int i = 0; i < n; ++i) out[i] += (double) in[i] * (g0 + dg * (double) (i + 1));
            }
        }
    }

    void end() noexcept { for (int i = 0; i < kMaxGains; ++i) cur[i] = to[i]; }
};

// Stereo fold of a wide master (busFormat.ts busConversion(format, '2.0'), the ME-4 rules): L and R at 1, C to both sides at
// sqrt(1/2), every other left / right speaker (surrounds, sides, rears, heights) to its own side at sqrt(1/2), LFE dropped.
// Writes kMaxCh gains per side; returns the format's channel count (0 for Stereo / unknown: all gains 0). Real-time safe.
inline int foldGains (Format f, double* gl, double* gr) noexcept
{
    for (int i = 0; i < kMaxCh; ++i) gl[i] = gr[i] = 0.0;
    const Layout* L = layoutOf (f);
    if (L == nullptr) return 0;
    constexpr double h = 0.70710678118654752440;
    auto place = [&] (const RingSpeaker& s)
    {
        if (s.index == 0) gl[0] = 1.0;            // L (every format starts L R)
        else if (s.index == 1) gr[1] = 1.0;       // R
        else if (s.azimuth > 0.0) gl[s.index] = h;
        else if (s.azimuth < 0.0) gr[s.index] = h;
        else gl[s.index] = gr[s.index] = h;       // C
    };
    for (int i = 0; i < L->earCount; ++i) place (L->ear[i]);
    for (int i = 0; i < L->heightCount; ++i) place (L->height[i]);
    return L->channels;
}
}
