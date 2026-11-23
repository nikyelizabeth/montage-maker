// Built-in processors of mm-audio-service (task DAW-C8). Header only, standard C++17, no JUCE.
//
// Real-time rules (same as RtEngine.h): process() and everything it calls never allocate, lock, do I/O or wait. All memory is
// inside the Fx object or in a "heavy" buffer that the control thread attached before the type was published. Every
// processor is strictly sample-sequential (no per-block state), so for constant parameters the output is bit-identical for
// any block size / segment cut. Parameters are atomics (a newer value replaces an older one); process() takes one snapshot of
// them per call.
//
// Processors (type id -> parameters p[0..kParams-1], units in the comment; ranges are clamped, never trusted):
//   1 EQ         4 bands, band i uses p[3i]=freq Hz, p[3i+1]=gain dB, p[3i+2]=Q. Band 0 low shelf, 1 and 2 peaking, 3 high shelf.
//   2 HighPass   p0 = freq Hz, p1 = slope dB/oct (12, 24, 36 or 48). Butterworth.
//   3 LowPass    same as HighPass.
//   4 Compressor p0 threshold dB, p1 ratio, p2 attack ms, p3 release ms, p4 knee dB, p5 makeup dB. Stereo linked detector.
//                Appended (G4 format note, defaults = the 1.6.10 sound): p6 key source 0 self / 1 external (no key connected =
//                self), p7 key high-pass Hz (< 20 = off, 20..500, 24 dB/oct, detector only), p8 detector 0 peak / 1 RMS (10 ms),
//                p9 stereo mode 0 stereo / 1 mid only / 2 side only (stereoMode), p10 oversampling 1 / 2 / 4 / 8 (0 = 1x;
//                detector, gain computer and gain run at the high rate through Oversample.h; latency oversampleLatency).
//   5 Limiter    p0 ceiling dBFS (dBTP in true-peak mode), p1 release ms, p2 input gain dB. Look-ahead (reports latency), the
//                output never exceeds the ceiling. Appended: p3 mode 0 sample peak / 1 true peak (4x oversampled detector,
//                mmloud::TruePeak; its look-ahead also covers the interpolation filter). p4 oversampling 1 / 2 / 4 / 8 (0 = 1x):
//                the detector reads the oversampled input and the gain is applied at the high rate (limiterLatency).
//   6 Gate       p0 threshold dB, p1 ratio (1 = off, large = gate), p2 attack ms, p3 release ms, p4 hold ms, p5 range dB (<= 0).
//                Appended: p6 key source, p7 key high-pass Hz (as the compressor), p8 look-ahead ms (0..10, reported as
//                latency), p9 hysteresis dB (0..12; 2 = the 1.6.10 gate), p10 stereo mode (as the compressor's p9).
//   Key input: Chain::process takes an optional key buffer per position (KeyIn); external key source with no buffer = self.
//   7 Delay      p0 time ms (1..1000), p1 feedback 0..0.95, p2 damping Hz, p3 ping-pong 0/1.
//                Appended: p4 tempo sync 0/1 (no tempo map in the graph = the manual time p0), p5 note value index 0..17
//                (noteBeats), p6 right-channel time offset % (-50..50, right = left * (1 + p6/100); 0 = the 1.6.10 delay).
//   8 Reverb     p0 size 0..1, p1 damping 0..1, p2 width 0..1. Output is the wet signal only (use the insert's dry/wet).
//                Appended: p3 pre-delay ms (0..200), p4 decay s (RT60 of the combs, 0.2..20; below 0.2 = from size as in
//                1.6.10), p5 low cut Hz on the wet (below 20 = off, 20..1000), p6 high cut Hz on the wet (below 1000 = off,
//                1000..20000), p7 early reflections share 0..1 (0 = late tail only, the 1.6.10 sound).
//  12 Chorus     p0 rate Hz (0.01..10), p1 depth ms (0..10, delay sweep), p2 delay ms (1..40), p3 voices 1..4, p4 stereo
//                spread 0..1 (right LFO phase offset 0..180 deg), p5 rate sync 0/1, p6 note value index (one LFO cycle). Wet only.
//  13 Flanger    p0 rate Hz, p1 depth ms (0..10), p2 delay ms (0.1..10), p3 feedback -0.95..0.95, p4 spread, p5 sync, p6 note.
//                Chorus and flanger: LFO phase 0 at reset (render start), so live and offline renders are identical.
//  10 Saturation p0 mode 0 soft clip (linear below 0.5, C2 tanh knee to a 1.0 ceiling) / 1 tape (tanh) / 2 tube (asymmetric:
//                tanh above 0, tanh(1.5x)/1.5 below, then a 5 Hz DC blocker) / 3 hard clip (+-1), p1 drive dB (0..36, before the
//                shaper), p2 tone dB (-12..12, tilt around 1 kHz: low shelf -tone/2, high shelf +tone/2), p3 output dB (-24..24),
//                p4 auto gain 0/1 (divides by the drive), p5 oversampling 1 / 2 / 4 / 8 (Kaiser half-band cascade, Oversample.h;
//                latency saturationLatency frames, independent of the sample rate). Drive 0 dB soft clip = linear below -6 dBFS.
//  11 Utility    p0 gain dB (-100..24; -100 = silence), p1 balance % (-100..100, the louder side stays at unity), p2 width %
//                (0..200, mid/side, the maths of src/shared/music/stereoWidth.ts in double precision), p3 invert left 0/1,
//                p4 invert right 0/1, p5 mono 0/1 (both = (L+R)/2), p6 swap L/R 0/1, p7 DC filter 0/1 (5 Hz, first order).
//                Order: polarity, swap, DC filter, mono or width, balance + gain. Gain, balance and width glide over ~5 ms.
//   9 ParametricEq 6 bands (shape, freq Hz, gain dB, Q at 4b), HP/LP slope + freq at 24..27, output dB at 28, stereo mode
//                at 29 (as the compressor's p9); see BuiltinEq.h.
//                Its parameter glides run on 16-frame steps counted from its reset, so it stays block-size independent too.
//  14 ConvReverb Convolution reverb (Convolver.h). p0 built-in IR index 0..5 (ConvIr.h BuiltinIr), p1 pre-delay ms (0..200),
//                p2 decay trim % (10..100 of the IR kept, faded out), p3 stereo width % (0..200, mid/side on the wet), p4 low cut Hz
//                on the wet (below 20 = off, 20..1000), p5 high cut Hz on the wet (below 1000 = off, 1000..20000), p6 output dB
//                (-24..24), p7 IR source 0 built-in / 1 the user IR attached to the insert (none attached = the built-in p0).
//                p0, p2 and p7 choose the IR: the control thread builds the convolver (InsertParams::conv), so automation of
//                those three has no effect on the audio thread. Wet only, latency mmconv::kLat frames; an IR change crossfades.
//  15 DeEsser    p0 frequency Hz (2000..12000; the detector hears everything above it through a 24 dB/oct Butterworth
//                high-pass), p1 threshold dB (-60..0, linked peak of the detector band), p2 range dB (0..24, the most it ever
//                reduces), p3 release ms (10..500; attack fixed at 0.5 ms), p4 mode 0 split (a high shelf at p0 whose gain is the
//                reduction, so mainly the band above p0 drops) / 1 wideband (the whole signal), p5 listen 0/1 (output = the
//                detector band, to tune p0). Below the threshold the output is the input bit for bit. No latency, no heavy buffer.
//  16 Multiband  3..5 band compressor, Linkwitz-Riley crossovers; parameter layout and behaviour in Multiband.h. Latency =
//                its look-ahead (p30 ms, mbLook). No heavy buffer (the look-ahead uses the Fx's own delay line).
//  17 Hardware   External hardware insert (R12b-hardware-inserts): the signal leaves on a device output pair and comes back on an
//                input pair. p0 send output (1-based first channel of the pair, 1..kHwCh), p1 return input (1-based first
//                channel), p2 round trip in frames (measured by the ping, 0..kMaxHwLat; reported as latency to PDC), p3 send gain
//                dB (-24..24), p4 return gain dB (-24..24), p5 channels 0 stereo pair / 1 mono (send (L+R)/2 on p0 only, return p1
//                on both sides). Needs the device view HwIo (the engine's, filled by the device callback per chunk); without a
//                device (offline render, tests, no chunk yet) it passes the input through delayed by p2, so every path stays
//                aligned. Heavy buffer: per channel [0, kHwRing) the chain's dry-delay ring, [kHwRing, 2 kHwRing) the no-device
//                ring (latencies above kMaxLat do not fit the chain's own dry line).
//  18 Amp        Guitar/bass amplifier (AU-creative-fx, original design, no third-party code): p0 voicing 0 clean / 1 crunch / 2 lead /
//                3 bass DI, p1 gain dB 0..48, p2 bass / p3 mid / p4 treble dB -12..12 (120 Hz shelf, 700 Hz bell, 3.2 kHz shelf), p5
//                tightness (input high-pass) Hz 20..400, p6 level dB -24..12, p7 oversampling 1/2/4/8. Latency = the oversampling
//                cascade (oversampleLatency). No heavy buffer.
//  19 Cabinet    Synthesised speaker cabinet (minimum-phase IIR, no impulse response, no latency): p0 model 0 open 1x12 / 1 combo 2x12 /
//                2 closed 4x12 / 3 bass 1x15 / 4 bass 8x10, p1 mic brightness dB -6..6, p2 level dB -24..12.
//  20..24 Phaser, AutoFilter, Transient shaper, Stereo imager, Bitcrusher / lo-fi (MX-effects-pack): parameter layout in
//                CreativeFx.h. Tempo-synced LFOs use the same tempo map and note values as chorus / flanger. No latency, no heavy buffer.
#pragma once

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstring>

#include "Loudness.h" // mmloud::TruePeak (true-peak limiter detector)
#include "Convolver.h" // mmconv::Convolver (convolution reverb)
#include "CreativeFx.h" // mmcreative::CreativeFx (phaser, auto-filter, transient shaper, stereo imager, bitcrusher)

#if defined(__SSE__) || defined(_M_X64) || defined(_M_IX86)
#include <xmmintrin.h>
#define MM_HAS_MXCSR 1
#else
#define MM_HAS_MXCSR 0
#endif

namespace mmdsp
{
// MX-0 cp2: flush-to-zero + denormals-are-zero for the scope of an audio callback (x86 SSE; restored on exit, so the
// caller's own floating point state is untouched). Values below ~1e-38 become exact zeros: a decaying filter/reverb tail
// can never fall into the slow denormal path. No allocation, no locks.
struct ScopedNoDenormals
{
    explicit ScopedNoDenormals (bool on = true) noexcept
    {
#if MM_HAS_MXCSR
        saved = _mm_getcsr();
        active = on;
        if (on) _mm_setcsr (saved | 0x8040u); // FTZ (bit 15) | DAZ (bit 6)
#else
        (void) on;
#endif
    }
    ~ScopedNoDenormals()
    {
#if MM_HAS_MXCSR
        if (active) _mm_setcsr (saved);
#endif
    }
    ScopedNoDenormals (const ScopedNoDenormals&) = delete;
    ScopedNoDenormals& operator= (const ScopedNoDenormals&) = delete;
private:
    unsigned int saved = 0;
    bool active = false;
};

constexpr int kMaxInserts = 6;
constexpr int kParams = 32;                     // values per insert (G4 format note: 16 -> 32 with parametricEq)
constexpr int kMaxLook = 256;                   // limiter look-ahead cap in frames
constexpr int kMaxLat = 1024;                   // most latency one insert reports, frames (gate look-ahead 10 ms up to 96 kHz)
constexpr int kHeavyFrames = 288000;            // per channel: 1.5 s at 192 kHz
constexpr int kHeavyBuffers = 8;                // delay/reverb buffers, shared pool
constexpr int kMaxBlockDsp = 4096;
constexpr float kSlew = 1.0f / 256.0f;          // dry/wet and bypass glide per sample (block independent)

// Ids are append-only (planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md): never renumber, a removed type keeps its id.
enum class FxType : uint8_t { None = 0, Eq = 1, HighPass = 2, LowPass = 3, Compressor = 4, Limiter = 5, Gate = 6, Delay = 7, Reverb = 8, ParametricEq = 9,
                               Saturation = 10, Utility = 11, Chorus = 12, Flanger = 13, ConvReverb = 14, DeEsser = 15,
                               Multiband = 16, Hardware = 17, Amp = 18, Cabinet = 19, Phaser = 20, AutoFilter = 21, Transient = 22,
                               Imager = 23, Crusher = 24 };
constexpr int kTypeCount = 25;
constexpr int kHwCh = 32;                       // device channels a hardware insert may address (send output / return input)
constexpr int kMaxHwLat = 131072;               // largest round trip a hardware insert reports, frames (2.7 s at 48 kHz)
constexpr int kHwRing = 140000;                 // per-channel ring length inside the heavy buffer (> kMaxHwLat; 2 rings fit)
// A wire id this build can run.
inline bool typeKnown (int k) { return k > 0 && k < kTypeCount; }

// Tempo map of the graph: `bpm` holds from timeline sample `sample` on (the first segment also covers earlier samples).
// Immutable with the graph; the audio thread only reads it.
struct TempoSeg { int64_t sample = 0; double bpm = 120.0; };
constexpr double kMinBpm = 20.0, kMaxBpm = 999.0;
constexpr size_t kMaxTempoSegs = 4096;
inline constexpr TempoSeg kNoTempo {}; // stand-in segment for a cursor that is never asked (unsynced)
// The tempo for one block: pos0 = the content-aligned timeline sample of the block's first frame. null/empty = no map.
struct TempoView { const TempoSeg* seg = nullptr; int count = 0; int64_t pos0 = 0; };
// Audio thread: walks the map sample by sample (one binary search per block), so a tempo change lands on its exact frame
// whatever the block size.
struct TempoCursor
{
    explicit TempoCursor (const TempoView& v) : seg (v.seg), count (v.count)
    {
        const TempoSeg* e = std::upper_bound (seg, seg + count, v.pos0, [] (int64_t s, const TempoSeg& t) { return s < t.sample; });
        idx = std::max (0, (int) (e - seg) - 1);
        next = idx + 1 < count ? seg[idx + 1].sample : INT64_MAX;
    }
    double bpmAt (int64_t pos)
    {
        while (pos >= next) { ++idx; next = idx + 1 < count ? seg[idx + 1].sample : INT64_MAX; }
        return seg[idx].bpm;
    }
    const TempoSeg* seg; int count; int idx = 0; int64_t next = INT64_MAX;
};
// Note value index 0..17 -> length in quarter-note beats: index / 3 = 1/1, 1/2, 1/4, 1/8, 1/16, 1/32; index % 3 = straight,
// dotted (x 1.5), triplet (x 2/3). 9 = 1/8 = 0.5 beats.
inline double noteBeats (float idx)
{
    const int k = std::clamp ((int) std::lround (idx), 0, 17);
    const double b = 4.0 / (double) (1 << (k / 3));
    return k % 3 == 1 ? b * 1.5 : (k % 3 == 2 ? b * 2.0 / 3.0 : b);
}

inline float clampf (float v, float lo, float hi) { return ! (v >= lo) ? lo : (v > hi ? hi : v); }
inline float flush (float v) { return std::fabs (v) < 1.0e-15f ? 0.0f : v; }
inline double flushD (double v) { return std::fabs (v) < 1.0e-15 ? 0.0 : v; }
inline double dbToLin (double db) { return std::pow (10.0, db / 20.0); }
inline double linToDb (double lin) { return 20.0 * std::log10 (lin + 1.0e-12); }

// Default parameter values (the renderer keeps the same table in src/shared/audioInserts.ts).
inline void defaultParams (FxType t, float* p)
{
    for (int i = 0; i < kParams; ++i) p[i] = 0.0f;
    switch (t)
    {
        case FxType::Eq:
            p[0] = 100; p[1] = 0; p[2] = 0.7f; p[3] = 400; p[4] = 0; p[5] = 1.0f;
            p[6] = 2500; p[7] = 0; p[8] = 1.0f; p[9] = 8000; p[10] = 0; p[11] = 0.7f;
            break;
        case FxType::HighPass: p[0] = 80; p[1] = 12; break;
        case FxType::LowPass: p[0] = 12000; p[1] = 12; break;
        case FxType::Compressor: p[0] = -18; p[1] = 3; p[2] = 10; p[3] = 120; p[4] = 6; p[5] = 0; p[10] = 1; break;
        case FxType::Limiter: p[0] = -1; p[1] = 80; p[2] = 0; p[4] = 1; break;
        case FxType::Gate: p[0] = -50; p[1] = 20; p[2] = 1; p[3] = 100; p[4] = 50; p[5] = -80; p[9] = 2; break;
        case FxType::Delay: p[0] = 350; p[1] = 0.35f; p[2] = 6000; p[3] = 0; p[5] = 9; break;
        case FxType::Reverb: p[0] = 0.5f; p[1] = 0.5f; p[2] = 1.0f; break;
        case FxType::Chorus: p[0] = 0.8f; p[1] = 3; p[2] = 15; p[3] = 2; p[4] = 1; break;
        case FxType::Flanger: p[0] = 0.25f; p[1] = 2; p[2] = 1; p[3] = 0.5f; p[4] = 0.5f; break;
        case FxType::Saturation: p[0] = 0; p[1] = 6; p[2] = 0; p[3] = 0; p[4] = 1; p[5] = 2; break;
        case FxType::Utility: p[0] = 0; p[1] = 0; p[2] = 100; break;
        case FxType::ConvReverb: p[0] = 1; p[1] = 0; p[2] = 100; p[3] = 100; break; // studio room, whole IR, width as recorded
        case FxType::DeEsser: p[0] = 6000; p[1] = -30; p[2] = 6; p[3] = 60; break; // split mode, listen off
        case FxType::Multiband:
            // 3 bands split at 150 Hz / 1.5 kHz (4th and 5th split at 6 / 12 kHz when used); per band threshold, ratio, attack,
            // release, gain; look-ahead off, output 0 dB
            p[0] = 3; p[1] = 150; p[2] = 1500; p[3] = 6000; p[4] = 12000;
            p[5] = -20; p[6] = 2; p[7] = 20; p[8] = 200; p[9] = 0;
            p[10] = -20; p[11] = 2; p[12] = 10; p[13] = 150; p[14] = 0;
            p[15] = -20; p[16] = 2; p[17] = 5; p[18] = 100; p[19] = 0;
            p[20] = -20; p[21] = 2; p[22] = 5; p[23] = 100; p[24] = 0;
            p[25] = -20; p[26] = 2; p[27] = 3; p[28] = 80; p[29] = 0;
            break;
        case FxType::Amp: p[0] = 1; p[1] = 18; p[2] = 0; p[3] = 0; p[4] = 0; p[5] = 80; p[6] = -6; p[7] = 2; break; // crunch, 18 dB gain, flat tone, 2x
        case FxType::Cabinet: p[0] = 2; p[1] = 0; p[2] = 0; break; // 4x12 closed back, neutral mic position, 0 dB
        case FxType::Phaser: p[0] = 0.4f; p[1] = 0.7f; p[2] = 800; p[3] = 4; p[4] = 0.3f; p[5] = 0.5f; p[6] = 0; p[7] = 0; break;
        case FxType::AutoFilter: p[0] = 0; p[1] = 800; p[2] = 0.6f; p[3] = 2; p[4] = 0.5f; p[5] = 0; p[6] = 0; p[7] = 0; p[8] = 0; p[9] = 100; break;
        case FxType::Transient: p[0] = 6; p[1] = 0; p[2] = 30; p[3] = 0; break;
        case FxType::Imager: p[0] = 100; p[1] = 100; p[2] = 100; p[3] = 200; p[4] = 4000; p[5] = 0; break;
        case FxType::Crusher: p[0] = 8; p[1] = 1; p[2] = 0; p[3] = 20000; p[4] = 0; break;
        case FxType::Hardware: p[0] = 3; p[1] = 1; break; // outputs 3-4 (not the main pair), inputs 1-2, not measured, 0 dB, stereo
        case FxType::ParametricEq:
            // 6 flat bands (low shelf, 4 bells, high shelf), high-/low-pass off, output 0 dB: a bit-exact passthrough
            p[0] = 2; p[1] = 80; p[2] = 0; p[3] = 0.7f;
            p[4] = 1; p[5] = 250; p[6] = 0; p[7] = 1.0f;
            p[8] = 1; p[9] = 1000; p[10] = 0; p[11] = 1.0f;
            p[12] = 1; p[13] = 2500; p[14] = 0; p[15] = 1.0f;
            p[16] = 1; p[17] = 6000; p[18] = 0; p[19] = 1.0f;
            p[20] = 3; p[21] = 12000; p[22] = 0; p[23] = 0.7f;
            p[24] = 0; p[25] = 30; p[26] = 0; p[27] = 18000; p[28] = 0;
            break;
        default: break;
    }
}

inline bool needsHeavy (FxType t) { return t == FxType::Delay || t == FxType::Reverb || t == FxType::Chorus || t == FxType::Flanger || t == FxType::Hardware; }
// Hardware insert round trip in frames (p2, clamped 0..kMaxHwLat; NaN = 0).
inline int hwLatency (const float* p) { return p[2] >= 1.0f ? (int) std::min<double> (std::floor ((double) p[2] + 0.5), (double) kMaxHwLat) : 0; }
// 0-based first device channel from a 1-based parameter (1..kHwCh-1 for a pair's first channel; NaN = channel 1).
inline int hwChannel (float v) { return v >= 1.0f ? std::min ((int) std::floor ((double) v + 0.5), kHwCh) - 1 : 0; }

// Device view for hardware inserts for one chunk of the device callback (R12b-hardware-inserts). Owned by the engine; the
// device callback (the audio thread) fills it before Engine::render and reads the claimed send channels after it; a graph
// worker that renders a track only reads `in` and writes the `out` channels it claimed. No allocation, no locks.
struct HwIo
{
    std::atomic<uint64_t> chunk { 0 };       // id of the current chunk; 0 = no device (hardware inserts pass through, delayed)
    int frames = 0;                          // frames of this chunk (<= kMaxBlockDsp)
    const float* in[kHwCh] = {};             // device inputs at the chunk's first frame (null = no such input)
    float* out[kHwCh] = {};                  // send staging per device output, kMaxBlockDsp frames each (owner: the callback)
    std::atomic<uint64_t> claim[kHwCh];      // chunk id of the insert that writes out[c] this chunk (one writer per channel)
    HwIo() { for (auto& c : claim) c.store (0, std::memory_order_relaxed); }
};
// Types that run on a control-thread-built convolver (InsertParams::conv) instead of a pool buffer.
inline bool needsConv (FxType t) { return t == FxType::ConvReverb; }
// Convolution reverb: frames of the crossfade from the previous IR to a new one (~50 ms).
inline int convFadeFrames (double rate) { return std::max (64, (int) std::lround (0.05 * rate)); }
// Convolution reverb pre-delay in frames (p1 ms, 0..200).
inline int convPreFrames (const float* p, double rate) { return std::min (mmconv::kMaxPreFrames, (int) std::lround (clampf (p[1], 0, 200) * 0.001 * rate)); }

// Look-ahead of the limiter in frames (the latency it reports in sample-peak mode).
inline int limiterLook (double rate) { return std::clamp ((int) std::lround (0.0015 * rate), 8, kMaxLook); }
// True-peak mode: frames between an input sample and the interpolated values mmloud::TruePeak reports around it (the
// filter is centred on its middle tap: 24 frames at 4x and 2x, none at 192 kHz and above where it does not oversample).
inline int truePeakDelay (double rate) { return mmloud::TruePeak::groupDelay (mmloud::TruePeak::factorFor (rate)); }
inline bool limiterTruePeak (const float* p) { return p[3] >= 0.5f; }
// Stereo mode of the compressor (p9), gate (p10) and parametric EQ (p29): 0 stereo (L/R, linked), 1 mid only, 2 side only.
// In a mid/side mode the processor sees mid = (L + R) / 2 in L and side = (L - R) / 2 in R, works on one of them (its own
// detector reads that one too, unless an external key is connected), and the result is decoded back to L/R.
inline int stereoModeIndex (FxType t) { return t == FxType::Compressor ? 9 : (t == FxType::Gate ? 10 : (t == FxType::ParametricEq ? 29 : -1)); }
inline int stereoMode (FxType t, const float* p)
{
    const int i = stereoModeIndex (t);
    if (i < 0) return 0;
    return p[i] >= 1.5f ? 2 : (p[i] >= 0.5f ? 1 : 0);
}
// Gate look-ahead in frames (p8 ms, 0..10; clamped to kMaxLat above 96 kHz).
inline int gateLook (const float* p, double rate) { return std::clamp ((int) std::lround (clampf (p[8], 0, 10) * 0.001 * rate), 0, kMaxLat); }
// Oversampling cascade (Oversample.h): half-band FIR orders (length 4K + 3). Stage A runs at 2x (passband 0..0.208 fs2,
// stopband from 0.292 fs2, ~110 dB), stage B at 4x (passband up to ~0.11 fs4, stopband from ~0.39 fs4), stage C at 8x
// (passband up to ~0.055 fs8, stopband from ~0.445 fs8; K = 5 is the shortest odd order that reaches the ~110 dB of the
// other stages over that transition). kHbC must be odd so 8x rounds to whole base frames.
constexpr int kHbA = 21, kHbB = 6, kHbC = 5;
// Oversampling factor from a parameter value: 1, 2, 4 or 8 (anything between rounds down to a supported factor).
inline int oversampleFactorFrom (float v) { return v >= 6.0f ? 8 : (v >= 3.0f ? 4 : (v >= 1.5f ? 2 : 1)); }
// Latency in base-rate frames of one pass through the cascade at any sample rate: 1x 0, 2x 43, 4x 50, 8x 53 (derivation in
// Oversample.h). src/shared/audioInserts.ts SATURATION_LATENCY_FRAMES mirrors it.
constexpr int oversampleLatency (int factor)
{
    return factor >= 8 ? 2 * kHbA + 1 + (2 * kHbB + 2 + kHbC + 1) / 2
         : factor >= 4 ? 2 * kHbA + 1 + kHbB + 1
         : factor >= 2 ? 2 * kHbA + 1
         : 0;
}
// Saturation oversampling factor from p5 (1, 2, 4 or 8).
inline int satFactor (const float* p) { return oversampleFactorFrom (p[5]); }
inline int saturationLatency (const float* p) { return oversampleLatency (satFactor (p)); }
// Compressor (p10) and limiter (p4) oversampling factor; saved projects without the parameter hold 0 = 1x.
inline int compFactor (const float* p) { return oversampleFactorFrom (p[10]); }
inline int limiterFactor (const float* p) { return oversampleFactorFrom (p[4]); }
// The factor a processor runs at (1 for types without oversampling). A change restarts the processor's state.
inline int fxFactor (FxType t, const float* p)
{
    if (t == FxType::Amp) return oversampleFactorFrom (p[7]);
    return t == FxType::Compressor ? compFactor (p) : (t == FxType::Limiter ? limiterFactor (p) : (t == FxType::Saturation ? satFactor (p) : 1));
}
// Oversampled true-peak mode: the true-peak detector runs at rate * f (4x material at 48 kHz needs no further interpolation);
// its delay in base frames. 24 high-rate frames whenever it interpolates, a whole number of base frames for f = 2, 4, 8.
inline int limiterTpDelay (const float* p, double rate)
{
    if (! limiterTruePeak (p)) return 0;
    const int f = limiterFactor (p);
    return f <= 1 ? truePeakDelay (rate) : truePeakDelay (rate * f) / f;
}
// Limiter latency in base frames: look-ahead + true-peak filter (+ the oversampling cascade and one frame for the gain ramp,
// see limitOs). The look-ahead and the gain smoothing stay at the base rate at any factor, so the attack and release sound
// the same at 1x and 8x.
inline int limiterLatency (const float* p, double rate)
{
    const int f = limiterFactor (p);
    return limiterLook (rate) + limiterTpDelay (p, rate) + (f > 1 ? oversampleLatency (f) + 1 : 0);
}
// The latency (frames) an insert reports to PDC. The one formula the audio thread and every control-thread sum use.
inline int latencyFor (FxType t, const float* p, double rate)
{
    if (t == FxType::Limiter) return limiterLatency (p, rate);
    if (t == FxType::Compressor) return oversampleLatency (compFactor (p));
    if (t == FxType::Gate) return gateLook (p, rate);
    if (t == FxType::Saturation) return saturationLatency (p);
    if (t == FxType::Amp) return oversampleLatency (oversampleFactorFrom (p[7])); // the cabinet is minimum phase IIR: no latency
    if (t == FxType::ConvReverb) return mmconv::kLat;
    if (t == FxType::Multiband) return std::clamp ((int) std::lround (clampf (p[30], 0, 10) * 0.001 * rate), 0, kMaxLat); // mbLook
    if (t == FxType::Hardware) return hwLatency (p); // the measured round trip (frames at the device rate it was measured at)
    return 0;
}
// With the type's default parameters (tests).
inline int latencyFor (FxType t, double rate)
{
    float p[kParams];
    defaultParams (t, p);
    return latencyFor (t, p, rate);
}

// ---- biquad (transposed direct form II, double precision for stable low-frequency filters) -------------------------------
struct Bq
{
    double b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
    double z1[2] = { 0, 0 }, z2[2] = { 0, 0 };

    void set (double B0, double B1, double B2, double A0, double A1, double A2)
    {
        b0 = B0 / A0; b1 = B1 / A0; b2 = B2 / A0; a1 = A1 / A0; a2 = A2 / A0;
    }
    void reset() { z1[0] = z1[1] = z2[0] = z2[1] = 0; }
    float tick (int ch, float x)
    {
        const double in = x;
        const double y = b0 * in + z1[ch];
        z1[ch] = b1 * in - a1 * y + z2[ch];
        z2[ch] = b2 * in - a2 * y;
        return (float) y;
    }
    void run (int ch, float* d, int n)
    {
        for (int i = 0; i < n; ++i) d[i] = tick (ch, d[i]);
    }

    static double w0 (double f, double rate) { return 6.283185307179586 * std::clamp (f, 10.0, 0.45 * rate) / rate; }
    void peak (double f, double gDb, double q, double rate)
    {
        const double A = std::pow (10.0, gDb / 40.0), w = w0 (f, rate), c = std::cos (w), al = std::sin (w) / (2.0 * std::max (q, 0.05));
        set (1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A);
    }
    void lowShelf (double f, double gDb, double q, double rate)
    {
        const double A = std::pow (10.0, gDb / 40.0), w = w0 (f, rate), c = std::cos (w), al = std::sin (w) / (2.0 * std::max (q, 0.05)), s = 2 * std::sqrt (A) * al;
        set (A * ((A + 1) - (A - 1) * c + s), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - s),
             (A + 1) + (A - 1) * c + s, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - s);
    }
    void highShelf (double f, double gDb, double q, double rate)
    {
        const double A = std::pow (10.0, gDb / 40.0), w = w0 (f, rate), c = std::cos (w), al = std::sin (w) / (2.0 * std::max (q, 0.05)), s = 2 * std::sqrt (A) * al;
        set (A * ((A + 1) + (A - 1) * c + s), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - s),
             (A + 1) - (A - 1) * c + s, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - s);
    }
    void highPass (double f, double q, double rate)
    {
        const double w = w0 (f, rate), c = std::cos (w), al = std::sin (w) / (2.0 * q);
        set ((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al);
    }
    void lowPass (double f, double q, double rate)
    {
        const double w = w0 (f, rate), c = std::cos (w), al = std::sin (w) / (2.0 * q);
        set ((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al);
    }
};

// Butterworth stage Qs for 2, 4, 6 and 8 poles.
inline int butterStages (float slope) { return slope >= 42 ? 4 : (slope >= 30 ? 3 : (slope >= 18 ? 2 : 1)); }
inline double butterQ (int stages, int i)
{
    const int n = stages * 2;
    return 1.0 / (2.0 * std::cos ((2.0 * i + 1.0) * 3.14159265358979323846 / (2.0 * n)));
}

// ---- half-band FIR for 2x up / down sampling (saturation oversampling) ---------------------------------------------------
// Kaiser-windowed ideal half-band, length N = 4K + 3, centre tap c = 2K + 1 = 0.5; every other tap at an even distance from
// the centre is zero. Only the 2K + 2 taps at even indices are stored (e[j] = h[2j]); they are symmetric and normalised to
// sum to 0.5, so the DC gain is exactly 1. Control thread (computed once, see halfBands()).
inline void designHalfBand (int K, double beta, double* e)
{
    const int N = 4 * K + 3, c = (N - 1) / 2;
    auto i0 = [] (double x) { double s = 1, t = 1; for (int k = 1; k < 50; ++k) { t *= (x / (2.0 * k)) * (x / (2.0 * k)); s += t; } return s; };
    const double pi = 3.14159265358979323846;
    double sum = 0;
    for (int j = 0; j < 2 * K + 2; ++j)
    {
        const int m = 2 * j - c; // odd distance from the centre
        const double r = 2.0 * (2 * j) / (N - 1) - 1.0;
        const double w = i0 (beta * std::sqrt (std::max (0.0, 1.0 - r * r))) / i0 (beta);
        e[j] = std::sin (pi * m / 2.0) / (pi * m) * w;
        sum += e[j];
    }
    for (int j = 0; j < 2 * K + 2; ++j) e[j] *= 0.5 / sum;
}
struct HalfBands
{
    double a[2 * kHbA + 2];
    double b[2 * kHbB + 2];
    HalfBands() { designHalfBand (kHbA, 11.2, a); designHalfBand (kHbB, 11.2, b); }
};
// The shared coefficient tables. First called from Fx's constructor (control thread), so the audio thread only reads them.
inline const HalfBands& halfBands() { static const HalfBands h; return h; }

// One channel of 2x up + down sampling through the half-band e (2K + 2 even taps). Audio thread: no allocation, fixed
// arrays; histories are doubled so every read is contiguous. Up then down delays by 2K + 1 input-rate frames.
template <int K>
struct HalfBand2x
{
    static constexpr int M = 2 * K + 2;
    float ux[2 * M] = {};               // up: input history, newest first from uw
    float ve[2 * M] = {}, vo[2 * M] = {}; // down: even / odd phase history, newest first from dw
    int uw = 0, dw = 0;
    void clear() { std::memset (ux, 0, sizeof (ux)); std::memset (ve, 0, sizeof (ve)); std::memset (vo, 0, sizeof (vo)); uw = dw = 0; }
    static double fir (const double* e, const float* h)
    {
        double acc = 0;
        for (int j = 0; j < M / 2; ++j) acc += e[j] * ((double) h[j] + (double) h[M - 1 - j]);
        return acc;
    }
    // y0, y1: the two output-rate samples for input x (zero-stuffed, gain 2)
    void up (float x, const double* e, float& y0, float& y1)
    {
        uw = uw == 0 ? M - 1 : uw - 1;
        ux[uw] = ux[uw + M] = x;
        y0 = (float) (2.0 * fir (e, ux + uw));
        y1 = ux[uw + K];
    }
    // one input-rate sample from the output-rate pair (v0 even, v1 odd)
    float down (float v0, float v1, const double* e)
    {
        dw = dw == 0 ? M - 1 : dw - 1;
        ve[dw] = ve[dw + M] = v0;
        vo[dw] = vo[dw + M] = v1;
        return (float) (fir (e, ve + dw) + 0.5 * (double) vo[dw + K + 1]);
    }
};

// Per-sample parameter glide (one pole, ~5 ms), snapped onto the target when within 1e-9 so a steady value is exact.
// Starts at the target after a reset, so constant parameters are never ramped. Strictly sample-sequential.
struct Glide
{
    double v = 0;
    bool on = false;
    double next (double t, double k)
    {
        if (! on) { v = t; on = true; return v; }
        v += (t - v) * k;
        if (std::fabs (t - v) <= 1.0e-9 * (1.0 + std::fabs (t))) v = t;
        return v;
    }
};
inline double glideCoef (double rate) { return 1.0 - std::exp (-1.0 / (0.005 * rate)); }
// First-order DC blocker pole (5 Hz).
inline double dcPole (double rate) { return std::exp (-6.283185307179586 * 5.0 / rate); }
} // namespace mmdsp

#include "Oversample.h"
#include "BuiltinEq.h"
#include "Multiband.h"

namespace mmdsp
{

struct Meter
{
    std::atomic<float> grDb { 0.0f };   // gain reduction (<= 0) of the most recent call, for the insert strip
    std::atomic<float> peak { 0.0f };   // output peak of the most recent call (linear), for the clipping indicator
};

// One processor instance. The state of every type lives here so a type change is a reset, never an allocation.
class Fx
{
public:
    Fx() { (void) halfBands(); } // control thread: the oversampling tables exist before any audio thread uses them

    // Audio thread. `heavy` is null unless the type needs it. Processes n frames in place. keyL/keyR: the external key
    // (sidechain) for this block, n frames each, or null; only the compressor and gate read it (keyR null = keyL on both).
    // tv: the graph's tempo map at this block, or null (tempo-synced delay and LFOs then use their manual time/rate).
    void process (FxType t, const float* p, float* L, float* R, int n, double rate, float* heavy, Meter& m,
                  const float* keyL = nullptr, const float* keyR = nullptr, const TempoView* tv = nullptr)
    {
        if (tv != nullptr && (tv->seg == nullptr || tv->count <= 0)) tv = nullptr;
        // 3589aa: a delay/reverb position can get a different (reused) pool buffer after a removal: start clean on it, so
        // the reverb's comb pointers never point into a buffer another position now owns.
        // A changed look-ahead (gate p8, limiter mode) is a new delay line: start clean too (the chain re-plans PDC for it).
        // So is a change of the detector input (key source, or the key connected/disconnected), so no stale filter state leaks.
        const int lat = latencyFor (t, p, rate);
        const bool ext = (t == FxType::Compressor || t == FxType::Gate) && p[6] >= 0.5f && keyL != nullptr;
        // A changed stereo mode means a different signal in each channel's filter/detector state: start clean.
        const int ms = stereoMode (t, p);
        // A changed oversampling factor means other filter histories and rates: start clean.
        const int os = fxFactor (t, p);
        if (t != cur || rate != curRate || (needsHeavy (t) && heavy != curHeavy) || lat != curLat || ext != curExt || ms != curMs || os != curOs)
        {
            curOs = os; // before reset(): the limiter prepares its true-peak detector for rate * os
            cur = t; curRate = rate; reset (t, rate, heavy);
            curLat = lat; curExt = ext; curMs = ms;
        }
        const float* kl = ext ? keyL : nullptr;
        const float* kr = ext ? (keyR != nullptr ? keyR : keyL) : nullptr;
        if (ms != 0)
        {
            for (int i = 0; i < n; ++i) { const float a = L[i], b = R[i]; L[i] = 0.5f * (a + b); R[i] = 0.5f * (a - b); }
            // own detector: the processed component only (on both detector inputs)
            if (kl == nullptr) kl = kr = ms == 1 ? L : R;
        }
        const bool doL = ms != 2, doR = ms != 1;
        switch (t)
        {
            case FxType::Eq: eq (p, L, R, n, rate); break;
            case FxType::HighPass: case FxType::LowPass: pass (t == FxType::HighPass, p, L, R, n, rate); break;
            case FxType::Compressor:
                if (os > 1) compOs (p, L, R, kl, kr, n, rate, m, doL, doR, os);
                else comp (p, L, R, kl, kr, n, rate, m, doL, doR);
                break;
            case FxType::Limiter: if (os > 1) limitOs (p, L, R, n, rate, m, os); else limit (p, L, R, n, rate, m); break;
            case FxType::Gate: gate (p, L, R, kl, kr, n, rate, m, doL, doR); break;
            case FxType::Delay: delay (p, L, R, n, rate, heavy, tv); break;
            case FxType::Reverb: reverb (p, L, R, n, rate, heavy); break;
            case FxType::ParametricEq: peq.process (p, L, R, n, rate, doL, doR); break;
            case FxType::Chorus: case FxType::Flanger: modulation (t == FxType::Flanger, p, L, R, n, rate, heavy, tv); break;
            case FxType::Saturation: saturate (p, L, R, n, rate); break;
            case FxType::Utility: utility (p, L, R, n, rate); break;
            case FxType::ConvReverb: convReverb (p, L, R, n, rate); break;
            case FxType::DeEsser: deEss (p, L, R, n, rate, m); break;
            case FxType::Multiband: m.grDb.store ((float) mb.process (p, L, R, n, rate, ring, lw), std::memory_order_relaxed); break;
            case FxType::Hardware: hardware (p, L, R, n, heavy); break;
            case FxType::Amp: amp (p, L, R, n, rate, os); break;
            case FxType::Cabinet: cabinet (p, L, R, n, rate); break;
            case FxType::Phaser: case FxType::AutoFilter:
            {
                // p6 sync, p7 note value (the same tempo map and cursor as chorus / flanger; no map = the manual rate)
                const bool sync = p[6] >= 0.5f && tv != nullptr;
                TempoCursor tc (sync ? *tv : TempoView { &kNoTempo, 1, 0 });
                const int64_t pos0 = sync ? tv->pos0 : 0;
                auto bpmAt = [&] (int i) { return tc.bpmAt (pos0 + i); };
                if (t == FxType::Phaser) cfx.phaser (p, L, R, n, rate, sync, bpmAt, noteBeats (p[7]));
                else cfx.autoFilter (p, L, R, n, rate, sync, bpmAt, noteBeats (p[7]));
                break;
            }
            case FxType::Transient: cfx.transient (p, L, R, n, rate); break;
            case FxType::Imager: cfx.imager (p, L, R, n, rate); break;
            case FxType::Crusher: cfx.crusher (p, L, R, n, rate); break;
            default: break;
        }
        if (ms != 0)
            for (int i = 0; i < n; ++i) { const float mid = L[i], side = R[i]; L[i] = mid + side; R[i] = mid - side; }
        float pk = 0.0f;
        for (int i = 0; i < n; ++i) pk = std::max (pk, std::max (std::fabs (L[i]), std::fabs (R[i])));
        m.peak.store (pk, std::memory_order_relaxed);
    }

    // Audio thread, before process()/reset() of a convolution reverb: the convolvers the insert's atomics hold for this
    // call (cur may be null while the control thread builds the first one: the wet signal is then silent). Only pointers
    // loaded for this call are ever dereferenced.
    void bindConv (mmconv::Convolver* c, mmconv::Convolver* old) { convIn = c; convOldIn = old; }

    // Device view a hardware insert sends to / returns from, and the frame of the current chunk this call starts at (both set
    // by the owning Chain before process; io null = no device).
    const HwIo* io = nullptr;
    int hwAt = 0;

    // Clears the tail/state (also called on a type change, and when an insert has been bypassed for good).
    void reset (FxType t, double rate, float* heavy)
    {
        if (t == FxType::ConvReverb)
        {
            if (convIn != nullptr) convIn->reset(); // allocation-free, ~0.5 MB cleared
            convSeen = convIn;
            convFadePos = INT32_MAX; // no crossfade: the previous tail is gone anyway
        }
        cur = t;
        curHeavy = heavy;
        for (auto& b : bq) b.reset();
        cabLp2.reset();
        cfx.reset();
        peq.reset();
        mb.reset();
        env = 0; grState = 0; gateEnv = 0; gateGain = 1; hold = 0; gateOpen = false; keyMs = 0; keyHpWas = false;
        deGr = 1.0e9; deF = 0;
        look = limiterLook (rate);
        prevPk = 0; osAvg = 1.0f;
        if (t == FxType::Limiter)
        {
            // allocation-free; the filter is only rebuilt when its interpolation factor changes (a rate or oversampling change)
            const double tpRate = rate * (curOs > 1 ? curOs : 1);
            const int f = mmloud::TruePeak::factorFor (tpRate);
            for (auto& x : tp) { if (f != tpFactor) x.prepare (tpRate); else x.clear(); }
            tpFactor = f;
        }
        lw = 0; relG = 1.0; sum = 0; dqHead = dqTail = 0; mw = 0;
        std::memset (ring, 0, sizeof (ring)); std::memset (mring, 0, sizeof (mring));
        for (auto& v : mring) v = 1.0f;
        sum = (double) (look + 1); // all-ones m ring
        curRate = rate;
        dw = 0; dsm = -1.0; dsmR = -1.0; dampL = dampR = 0;
        lfo = 0; cw = 0;
        for (int ch = 0; ch < 2; ++ch) { satOs[ch].clear(); keyOs[ch].clear(); dcX[ch] = dcY[ch] = 0; }
        gDrive = gPost = gWidth = gLeft = gRight = Glide {};
        std::memset (dqIdx, 0, sizeof (dqIdx)); std::memset (dqVal, 0, sizeof (dqVal));
        sampleIdx = 0;
        hwW = 0; hwFill = 0; // the no-device ring's old content is masked by hwFill, not erased
        if (heavy != nullptr && needsHeavy (t) && t != FxType::Hardware) // hardware rings are masked by their fill counts instead
        {
            const int len = std::min (kHeavyFrames, (int) (1.2 * rate) + 8);
            std::memset (heavy, 0, sizeof (float) * (size_t) len);
            std::memset (heavy + kHeavyFrames, 0, sizeof (float) * (size_t) len);
            if (t == FxType::Reverb) setupReverb (heavy, rate);
        }
    }

private:
    // ---- hardware insert (type 17), audio thread or the graph worker rendering this track; no allocation, no locks ----
    int hwW = 0, hwFill = 0;   // no-device ring: write index, frames written since reset (older reads are silence)
    uint64_t hwOwn[2] = {};    // chunk for which this insert claimed its send channel(s)

    // One send channel for this chunk: true when this insert writes it (claimed now or earlier in the same chunk). A channel
    // another insert claimed first is not written (its signal would be mixed by two writers at once).
    bool hwClaim (int side, int c, uint64_t ch, int frames)
    {
        if (c < 0 || c >= kHwCh || io->out[c] == nullptr) return false;
        if (hwOwn[side] == ch) return true;
        auto& slot = const_cast<HwIo*> (io)->claim[c];
        uint64_t prev = slot.load (std::memory_order_relaxed);
        if (prev == ch || ! slot.compare_exchange_strong (prev, ch, std::memory_order_acq_rel)) return false;
        hwOwn[side] = ch;
        std::memset (io->out[c], 0, sizeof (float) * (size_t) frames); // frames this insert never reaches stay silent
        return true;
    }

    void hardware (const float* p, float* L, float* R, int n, float* heavy)
    {
        const uint64_t ch = io != nullptr ? io->chunk.load (std::memory_order_acquire) : 0;
        if (ch == 0)
        {
            // No device: pass through, delayed by the round trip, so the track lines up exactly as PDC planned it.
            const int lat = hwLatency (p);
            float* a = heavy + kHwRing;
            float* b = heavy + kHeavyFrames + kHwRing;
            for (int i = 0; i < n; ++i)
            {
                a[hwW] = L[i]; b[hwW] = R[i];
                if (hwFill < kHwRing) ++hwFill;
                const int rp = (hwW + kHwRing - lat) % kHwRing;
                const bool valid = lat < hwFill;
                L[i] = valid ? a[rp] : 0.0f; R[i] = valid ? b[rp] : 0.0f;
                hwW = (hwW + 1) % kHwRing;
            }
            return;
        }
        const int at = hwAt, frames = io->frames;
        const bool mono = p[5] >= 0.5f;
        const int so = hwChannel (p[0]), ri = hwChannel (p[1]);
        const float sg = (float) dbToLin (clampf (p[3], -24, 24)), rg = (float) dbToLin (clampf (p[4], -24, 24));
        const int m = std::max (0, std::min (n, frames - at)); // frames of this call inside the chunk (more = a bug upstream: silence)
        float* sL = hwClaim (0, so, ch, frames) ? io->out[so] + at : nullptr;
        float* sR = mono ? nullptr : (hwClaim (1, so + 1, ch, frames) ? io->out[so + 1] + at : nullptr);
        for (int i = 0; i < m; ++i)
        {
            if (mono) { if (sL != nullptr) sL[i] = 0.5f * (L[i] + R[i]) * sg; }
            else { if (sL != nullptr) sL[i] = L[i] * sg; if (sR != nullptr) sR[i] = R[i] * sg; }
        }
        const float* rL = ri < kHwCh ? io->in[ri] : nullptr;
        const float* rR = mono ? rL : (ri + 1 < kHwCh ? io->in[ri + 1] : nullptr);
        for (int i = 0; i < n; ++i)
        {
            L[i] = (i < m && rL != nullptr) ? rL[at + i] * rg : 0.0f;
            R[i] = (i < m && rR != nullptr) ? rR[at + i] * rg : 0.0f;
        }
    }

    FxType cur = FxType::None;
    float* curHeavy = nullptr; // the buffer the delay/reverb state was set up on
    double curRate = 0;
    int curLat = 0;            // latency the state was set up for (frames)
    bool curExt = false;       // the detector reads an external key
    int curMs = 0;             // stereo mode the state was set up for (stereoMode)
    int curOs = 1;             // oversampling factor the state was set up for (fxFactor)
    Bq bq[4];                  // EQ / pass filters; the compressor and gate use bq[0..1] as their key high-pass
    Bq cabLp2;                 // cabinet: second low-pass stage (24 dB/oct fizz cut)
    ParametricEq peq;
    mmcreative::CreativeFx cfx; // phaser / auto-filter / transient shaper / imager / crusher (one type at a time per Fx)
    Multiband mb;             // multiband compressor; its look-ahead shares `ring` / `lw` (one type at a time per Fx)

    // dynamics
    double env = 0, grState = 0;
    double gateEnv = 0, gateGain = 1;
    double keyMs = 0;          // compressor RMS detector: mean square of the key
    int hold = 0;
    bool gateOpen = false;

    // limiter: delay ring, raw gain, sliding minimum (monotone deque), moving average of the minimum.
    // The gate's look-ahead delay line shares `ring` and `lw` (one type at a time per Fx).
    int look = 72;
    float ring[2][kMaxLat + 1] = {};
    mmloud::TruePeak tp[2];    // true-peak detector per channel (limiter p3 = 1)
    int tpFactor = 0;          // oversampling factor tp[] is prepared for (0 = not yet)
    double prevPk = 0;         // true-peak mode: the previous detector value (a gain covers both intervals around a sample)
    float osAvg = 1.0f;        // oversampled limiter: the previous frame's gain (the start of this frame's gain ramp)
    int lw = 0;
    double relG = 1.0;
    float mring[kMaxLook + 1] = {};   // m[j] values for the moving average (D + 1 entries)
    int mw = 0;
    double sum = 0;
    int64_t dqIdx[kMaxLook + 2] = {};
    float dqVal[kMaxLook + 2] = {};
    int dqHead = 0, dqTail = 0;       // indices modulo kMaxLook + 2
    int64_t sampleIdx = 0;

    // delay (dsm/dsmR: smoothed read distance in frames, left / right)
    int dw = 0;
    double dsm = -1.0, dsmR = -1.0;
    float dampL = 0, dampR = 0;

    // chorus / flanger: LFO phase in cycles (0..1), write position
    double lfo = 0;
    int cw = 0;

    // saturation (oversampling cascade per channel, Oversample.h) and utility; DC blocker shared. The oversampled compressor
    // and limiter use satOs for the audio path and keyOs for the detector input (one type at a time per Fx).
    Oversampler satOs[2];
    Oversampler keyOs[2];
    double dcX[2] = { 0, 0 }, dcY[2] = { 0, 0 };
    Glide gDrive, gPost, gWidth, gLeft, gRight;

    // convolution reverb (bindConv): this call's convolvers, the one processed last (identity only, never dereferenced: it
    // may be gone), crossfade position from the old IR
    mmconv::Convolver* convIn = nullptr;
    mmconv::Convolver* convOldIn = nullptr;
    const mmconv::Convolver* convSeen = nullptr;
    int convFadePos = INT32_MAX;

    // ---- convolution reverb: wet = IR (crossfaded from the previous IR after a change), then width, cuts, output gain ----
    void convReverb (const float* p, float* L, float* R, int n, double rate)
    {
        if (convIn != convSeen) { convSeen = convIn; convFadePos = 0; }
        const int pre = convPreFrames (p, rate), fadeLen = convFadeFrames (rate);
        mmconv::Convolver* now = convIn;
        mmconv::Convolver* old = convOldIn;
        constexpr int kChunk = 256;
        float tl[kChunk], tr[kChunk];
        for (int o = 0; o < n; o += kChunk)
        {
            const int m = std::min (kChunk, n - o);
            float* l = L + o;
            float* r = R + o;
            const bool fading = convFadePos < fadeLen && old != nullptr && old != now;
            if (! fading) convFadePos = INT32_MAX;
            if (fading) { std::memcpy (tl, l, sizeof (float) * (size_t) m); std::memcpy (tr, r, sizeof (float) * (size_t) m); }
            if (now != nullptr) now->process (l, r, m, pre);
            else { std::memset (l, 0, sizeof (float) * (size_t) m); std::memset (r, 0, sizeof (float) * (size_t) m); }
            if (fading)
            {
                old->process (tl, tr, m, pre);
                for (int i = 0; i < m; ++i)
                {
                    // equal power: the two tails are uncorrelated
                    const double x = std::min (1.0, (double) (convFadePos + i) / fadeLen) * 1.5707963267948966;
                    const float gn = (float) std::sin (x), go = (float) std::cos (x);
                    l[i] = l[i] * gn + tl[i] * go;
                    r[i] = r[i] * gn + tr[i] * go;
                }
                convFadePos += m;
            }
        }
        const double k = glideCoef (rate);
        const double w = 0.01 * clampf (p[3], 0, 200), gain = dbToLin (clampf (p[6], -24, 24));
        for (int i = 0; i < n; ++i)
        {
            const double ws = gWidth.next (w, k), g = gPost.next (gain, k);
            const double mid = 0.5 * ((double) L[i] + R[i]), side = 0.5 * ((double) L[i] - R[i]) * ws;
            L[i] = (float) ((mid + side) * g);
            R[i] = (float) ((mid - side) * g);
        }
        if (p[4] >= 20.0f)
        {
            bq[0].highPass (clampf (p[4], 20, 1000), 0.7071067811865476, rate);
            bq[0].run (0, L, n); bq[0].run (1, R, n);
        }
        if (p[5] >= 1000.0f)
        {
            bq[1].lowPass (clampf (p[5], 1000, 20000), 0.7071067811865476, rate);
            bq[1].run (0, L, n); bq[1].run (1, R, n);
        }
    }

    // reverb
    static constexpr int kComb = 8, kAp = 4, kEarly = 8;
    struct Rv
    {
        int combLen[2][kComb] = {}, apLen[2][kAp] = {};
        float* comb[2][kComb] = {};
        float* ap[2][kAp] = {};
        int combPos[2][kComb] = {}, apPos[2][kAp] = {};
        float store[2][kComb] = {};
        float fb[2][kComb] = {};   // per-comb feedback for the decay-time mode (fbDecay s, fbRate Hz)
        float fbDecay = -1.0f;
        double fbRate = 0;
        float* pre = nullptr;      // mono input line: pre-delay + early taps (preLen frames)
        int preLen = 0, preW = 0;
        int early[2][kEarly] = {}; // early tap distances in frames
    } rv;

    void setupReverb (float* heavy, double rate)
    {
        static const int ct[kComb] = { 1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617 };
        static const int at[kAp] = { 556, 441, 341, 225 };
        const double sc = rate / 44100.0;
        for (int ch = 0; ch < 2; ++ch)
        {
            float* base = heavy + (size_t) ch * kHeavyFrames;
            size_t o = 0;
            for (int i = 0; i < kComb; ++i)
            {
                rv.combLen[ch][i] = std::max (8, (int) std::lround ((ct[i] + 23 * ch) * sc));
                rv.comb[ch][i] = base + o; o += (size_t) rv.combLen[ch][i];
                rv.combPos[ch][i] = 0; rv.store[ch][i] = 0;
            }
            for (int i = 0; i < kAp; ++i)
            {
                rv.apLen[ch][i] = std::max (8, (int) std::lround ((at[i] + 23 * ch) * sc));
                rv.ap[ch][i] = base + o; o += (size_t) rv.apLen[ch][i];
                rv.apPos[ch][i] = 0;
            }
            if (ch == 0)
            {
                // pre-delay (<= 200 ms) plus the latest early tap (< 100 ms); inside the region reset() clears (1.2 s)
                rv.pre = base + o; rv.preLen = (int) (0.3 * rate) + 2; rv.preW = 0;
            }
            // early reflection taps (ms): irregular spacing, the right channel slightly later so the two are decorrelated
            static const float et[kEarly] = { 7.1f, 11.3f, 17.9f, 23.4f, 31.7f, 41.2f, 53.9f, 67.3f };
            for (int i = 0; i < kEarly; ++i) rv.early[ch][i] = std::max (1, (int) std::lround ((et[i] + 2.3f * (float) ch * (float) (i % 3)) * 0.001 * rate));
        }
        rv.fbDecay = -1.0f;
    }

    // ---- EQ ----
    void eq (const float* p, float* L, float* R, int n, double rate)
    {
        bq[0].lowShelf (clampf (p[0], 20, 20000), clampf (p[1], -24, 24), clampf (p[2], 0.1f, 4), rate);
        bq[1].peak (clampf (p[3], 20, 20000), clampf (p[4], -24, 24), clampf (p[5], 0.1f, 18), rate);
        bq[2].peak (clampf (p[6], 20, 20000), clampf (p[7], -24, 24), clampf (p[8], 0.1f, 18), rate);
        bq[3].highShelf (clampf (p[9], 20, 20000), clampf (p[10], -24, 24), clampf (p[11], 0.1f, 4), rate);
        for (auto& b : bq) { b.run (0, L, n); b.run (1, R, n); }
    }

    void pass (bool high, const float* p, float* L, float* R, int n, double rate)
    {
        const int st = butterStages (p[1]);
        const double f = clampf (p[0], 10, 22000);
        for (int s = 0; s < st; ++s)
        {
            if (high) bq[s].highPass (f, butterQ (st, s), rate); else bq[s].lowPass (f, butterQ (st, s), rate);
            bq[s].run (0, L, n); bq[s].run (1, R, n);
        }
    }

    static double coef (double ms, double rate) { return std::exp (-1.0 / (std::max (ms, 0.01) * 0.001 * rate)); }

    // ---- key (sidechain) detector input, shared by the compressor and gate ----
    bool keyHpWas = false;
    // Sets up the key high-pass for this block (p7 Hz, < 20 = off). Returns whether it is on. A filter switched on starts clean.
    bool keyHighPass (const float* p, double rate)
    {
        const bool on = p[7] >= 20.0f;
        if (on)
        {
            if (! keyHpWas) { bq[0].reset(); bq[1].reset(); }
            const double f = clampf (p[7], 20, 500);
            bq[0].highPass (f, butterQ (2, 0), rate);
            bq[1].highPass (f, butterQ (2, 1), rate);
        }
        keyHpWas = on;
        return on;
    }
    // Detector samples a/b for frame i: the external key when connected (kl non-null), else the main input (read before the
    // caller overwrites L[i]/R[i]), through the key high-pass when on. Audio thread.
    void keySample (const float* L, const float* R, const float* kl, const float* kr, int i, bool hp, float& a, float& b)
    {
        a = kl != nullptr ? kl[i] : L[i];
        b = kr != nullptr ? kr[i] : R[i];
        if (hp) { a = bq[1].tick (0, bq[0].tick (0, a)); b = bq[1].tick (1, bq[0].tick (1, b)); }
    }

    // ---- compressor: feed-forward, peak (or RMS) detector in dB, soft knee, attack/release on the gain reduction ----
    // doL / doR: channels the gain applies to (mid/side mode: one of mid in L, side in R).
    void comp (const float* p, float* L, float* R, const float* kl, const float* kr, int n, double rate, Meter& m, bool doL, bool doR)
    {
        const double thr = clampf (p[0], -60, 0), ratio = clampf (p[1], 1, 100), knee = clampf (p[4], 0, 24), mk = clampf (p[5], -24, 24);
        const double ca = coef (clampf (p[2], 0.05f, 500), rate), cr = coef (clampf (p[3], 1, 5000), rate);
        const bool hp = keyHighPass (p, rate), rms = p[8] >= 0.5f;
        const double cms = coef (10.0, rate);
        double worst = 0;
        for (int i = 0; i < n; ++i)
        {
            float a, b;
            keySample (L, R, kl, kr, i, hp, a, b);
            double lvl;
            if (rms)
            {
                keyMs = cms * keyMs + (1 - cms) * 0.5 * ((double) a * a + (double) b * b);
                lvl = 10.0 * std::log10 (keyMs + 1.0e-24);
            }
            else lvl = linToDb (std::max (std::fabs (a), std::fabs (b)));
            const double target = compTarget (lvl, thr, ratio, knee);
            const double c = target < grState ? ca : cr;
            grState = c * grState + (1 - c) * target;
            worst = std::min (worst, grState);
            const float g = (float) dbToLin (grState + mk);
            if (doL) L[i] *= g;
            if (doR) R[i] *= g;
        }
        m.grDb.store ((float) worst, std::memory_order_relaxed);
    }
    // Gain-computer target (dB, <= 0) for a detector level `lvl` dB: soft knee of width `knee` dB around the threshold.
    static double compTarget (double lvl, double thr, double ratio, double knee)
    {
        const double over = lvl - thr;
        double outDb;
        if (2 * over < -knee) outDb = lvl;
        else if (knee > 0 && 2 * std::fabs (over) <= knee) outDb = lvl + (1.0 / ratio - 1.0) * (over + knee / 2) * (over + knee / 2) / (2 * knee);
        else outDb = thr + over / ratio;
        return outDb - lvl;
    }

    // ---- compressor at f = 2, 4 or 8 x the rate (p10): the detector, gain computer, attack/release and the gain itself
    // run on the oversampled signal, so the gain modulation's sidebands above the base Nyquist are filtered out instead of
    // folding back. Both channels go through the cascade (also the one a mid/side mode leaves alone) so they stay aligned
    // with the reported latency. The key high-pass and the mid/side matrix stay at the base rate (linear, unaffected).
    // Audio thread: no allocation, fixed per-Fx cascades.
    void compOs (const float* p, float* L, float* R, const float* kl, const float* kr, int n, double rate, Meter& m, bool doL, bool doR, int f)
    {
        const double fr = rate * f;
        const double thr = clampf (p[0], -60, 0), ratio = clampf (p[1], 1, 100), knee = clampf (p[4], 0, 24), mk = clampf (p[5], -24, 24);
        const double ca = coef (clampf (p[2], 0.05f, 500), fr), cr = coef (clampf (p[3], 1, 5000), fr);
        const bool hp = keyHighPass (p, rate), rms = p[8] >= 0.5f;
        const double cms = coef (10.0, fr);
        // detector source per side: 0 the main left samples, 1 the main right samples, 2 its own cascade (a connected or
        // filtered key). Unfiltered self keying reuses the main cascade: the same input gives the same oversampled samples.
        const int srcA = hp ? 2 : ((kl == nullptr || kl == L) ? 0 : (kl == R ? 1 : 2));
        const int srcB = hp ? 2 : ((kr == nullptr || kr == R) ? 1 : (kr == L ? 0 : 2));
        float ul[8], ur[8], ua[8], ub[8];
        double worst = 0;
        for (int i = 0; i < n; ++i)
        {
            float a, b;
            keySample (L, R, kl, kr, i, hp, a, b); // reads L[i] / R[i] before they are overwritten
            satOs[0].up (L[i], f, ul);
            satOs[1].up (R[i], f, ur);
            const float* da = srcA == 0 ? ul : (srcA == 1 ? ur : ua);
            const float* db = srcB == 0 ? ul : (srcB == 1 ? ur : ub);
            if (srcA == 2) keyOs[0].up (a, f, ua);
            if (srcB == 2) keyOs[1].up (b, f, ub);
            for (int k = 0; k < f; ++k)
            {
                double lvl;
                if (rms)
                {
                    keyMs = cms * keyMs + (1 - cms) * 0.5 * ((double) da[k] * da[k] + (double) db[k] * db[k]);
                    lvl = 10.0 * std::log10 (keyMs + 1.0e-24);
                }
                else lvl = linToDb (std::max (std::fabs (da[k]), std::fabs (db[k])));
                const double target = compTarget (lvl, thr, ratio, knee);
                const double c = target < grState ? ca : cr;
                grState = c * grState + (1 - c) * target;
                worst = std::min (worst, grState);
                const float g = (float) dbToLin (grState + mk);
                if (doL) ul[k] *= g;
                if (doR) ur[k] *= g;
            }
            L[i] = satOs[0].down (ul, f);
            R[i] = satOs[1].down (ur, f);
        }
        m.grDb.store ((float) worst, std::memory_order_relaxed);
    }

    // ---- de-esser: linked peak of the band above p0 (bq[0..1], 24 dB/oct) drives a gain reduction pulled down to the
    // threshold (no ratio: everything over it is removed), at most p2 dB. Split mode applies it as a high shelf at p0 (bq[2],
    // Q 0.707) whose gain follows the reduction sample by sample; at 0 dB its coefficients are b == a, so it passes the input
    // bit for bit. Audio thread; no allocation; the shelf is re-designed only when the reduction or the frequency changes.
    double deGr = 1.0e9, deF = 0;  // reduction (dB) and frequency the shelf in bq[2] was designed for
    void deEss (const float* p, float* L, float* R, int n, double rate, Meter& m)
    {
        const double f = clampf (p[0], 2000, 12000), thr = clampf (p[1], -60, 0), range = clampf (p[2], 0, 24);
        const double ca = coef (0.5, rate), cr = coef (clampf (p[3], 10, 500), rate);
        const bool wide = p[4] >= 0.5f, listen = p[5] >= 0.5f;
        bq[0].highPass (f, butterQ (2, 0), rate);
        bq[1].highPass (f, butterQ (2, 1), rate);
        double worst = 0;
        for (int i = 0; i < n; ++i)
        {
            const float dl = bq[1].tick (0, bq[0].tick (0, L[i])), dr = bq[1].tick (1, bq[0].tick (1, R[i]));
            const double over = linToDb (std::max (std::fabs (dl), std::fabs (dr))) - thr;
            const double target = over > 0 ? -std::min (range, over) : 0.0; // <= 0
            const double c = target < grState ? ca : cr;
            grState = flushD (c * grState + (1 - c) * target);
            worst = std::min (worst, grState);
            if (listen) { L[i] = dl; R[i] = dr; continue; }
            if (wide)
            {
                if (grState == 0.0) continue; // nothing to remove: the input passes unchanged
                const double g = dbToLin (grState);
                L[i] = (float) (L[i] * g); R[i] = (float) (R[i] * g);
                continue;
            }
            if (grState != deGr || f != deF) { bq[2].highShelf (f, grState, 0.7071067811865476, rate); deGr = grState; deF = f; }
            L[i] = bq[2].tick (0, L[i]); R[i] = bq[2].tick (1, R[i]);
        }
        m.grDb.store ((float) worst, std::memory_order_relaxed);
    }

    // ---- gate / expander ----
    // The detector runs on the undelayed key (or input); with look-ahead the audio is delayed by gateLook frames, so the gate
    // is already open when a transient arrives. The hysteresis (p9) is how far below the threshold the level must fall to close.
    // doL / doR as for comp(); the look-ahead delays both channels so they stay aligned.
    void gate (const float* p, float* L, float* R, const float* kl, const float* kr, int n, double rate, Meter& m, bool doL, bool doR)
    {
        const double thr = clampf (p[0], -90, 0), ratio = clampf (p[1], 1, 100), range = clampf (p[5], -90, 0);
        const double ca = coef (clampf (p[2], 0.05f, 200), rate), cr = coef (clampf (p[3], 1, 5000), rate), cl = coef (5.0, rate);
        const int holdN = (int) (clampf (p[4], 0, 2000) * 0.001 * rate);
        const double hyst = clampf (p[9], 0, 12);
        const int la = gateLook (p, rate);
        const bool hp = keyHighPass (p, rate);
        const int cap = kMaxLat + 1;
        double worst = 0;
        for (int i = 0; i < n; ++i)
        {
            float ka, kb;
            keySample (L, R, kl, kr, i, hp, ka, kb);
            const double a = std::max (std::fabs (ka), std::fabs (kb));
            gateEnv = a > gateEnv ? a : cl * gateEnv + (1 - cl) * a;
            const double lvl = linToDb (gateEnv);
            if (lvl > thr) { gateOpen = true; hold = holdN; }
            else if (lvl < thr - hyst) { if (hold > 0) --hold; else gateOpen = false; }
            double targetDb = 0;
            if (! gateOpen) targetDb = std::max (range, (lvl - thr) * (ratio - 1.0));
            const double targetLin = dbToLin (targetDb);
            const double c = targetLin > gateGain ? ca : cr;
            gateGain = c * gateGain + (1 - c) * targetLin;
            worst = std::min (worst, linToDb (gateGain));
            const float gL = doL ? (float) gateGain : 1.0f, gR = doR ? (float) gateGain : 1.0f;
            if (la == 0) { L[i] *= gL; R[i] *= gR; continue; }
            ring[0][lw] = L[i]; ring[1][lw] = R[i];
            const int rp = (lw + cap - la) % cap;
            L[i] = ring[0][rp] * gL; R[i] = ring[1][rp] * gR;
            lw = (lw + 1) % cap;
        }
        m.grDb.store ((float) worst, std::memory_order_relaxed);
    }

    // ---- limiter ----
    // raw[n] = ceiling / peak[n] (<= 1); recovery is a one-pole release that never rises above raw; the minimum over the
    // last D + 1 values is averaged over D + 1 values. Output sample x[n - D] is multiplied by that average, which is <= raw[n - D]
    // (every averaged minimum covers index n - D), so the ceiling holds exactly; a final clip covers float rounding.
    // True-peak mode: the detector value for frame n is the largest interpolated value around input frame n - G (G =
    // truePeakDelay), so the raw gain belongs to that frame and the audio is delayed by D + G. A frame's raw gain also covers
    // the interval before it (max with the previous value), and the target sits kTpMargin below the ceiling for the small gain
    // change across the interpolation filter while the gain moves; for a steady gain the interpolated output equals the gain
    // times the interpolated input exactly.
    static constexpr double kTpMargin = 0.99426; // -0.05 dB
    void limit (const float* p, float* L, float* R, int n, double rate, Meter& m)
    {
        const int D = look;
        const bool tpm = limiterTruePeak (p);
        const int G = tpm ? truePeakDelay (rate) : 0;
        const double ceil = dbToLin (clampf (p[0], -24, 0)), inG = dbToLin (clampf (p[2], -12, 24));
        const double ceilT = tpm ? ceil * kTpMargin : ceil;
        const double rel = 1.0 - coef (clampf (p[1], 1, 2000), rate);
        const int cap = kMaxLat + 1;       // ring size for the delayed signal (any size above D + G gives the same output)
        const int dqN = kMaxLook + 2;
        double worst = 1.0;
        for (int i = 0; i < n; ++i)
        {
            const float xl = (float) (L[i] * inG), xr = (float) (R[i] * inG);
            double pk;
            if (tpm)
            {
                const double t = std::max (tp[0].run (xl), tp[1].run (xr));
                pk = std::max (t, prevPk);
                prevPk = t;
            }
            else pk = std::max (std::fabs ((double) xl), std::fabs ((double) xr));
            double raw = pk > ceilT ? ceilT / pk : 1.0;
            relG = std::min (raw, relG + (1.0 - relG) * rel);
            const float g = (float) std::min (raw, relG);
            // sliding minimum over the last D + 1 values of g (monotone deque)
            while (dqHead != dqTail)
            {
                const int last = (dqTail + dqN - 1) % dqN;
                if (dqVal[last] >= g) dqTail = last; else break;
            }
            dqIdx[dqTail] = sampleIdx; dqVal[dqTail] = g; dqTail = (dqTail + 1) % dqN;
            while (dqIdx[dqHead] < sampleIdx - D) dqHead = (dqHead + 1) % dqN;
            const float mn = dqVal[dqHead];
            // moving average over the last D + 1 minima
            sum += (double) mn - (double) mring[mw];
            mring[mw] = mn; mw = (mw + 1) % (D + 1);
            // mring has capacity cap but only D + 1 slots are used; entries beyond are never read
            const float avg = (float) (sum / (double) (D + 1));
            // delayed input
            ring[0][lw] = xl; ring[1][lw] = xr;
            const int rp = (lw + cap - D - G) % cap;
            float ol = ring[0][rp] * avg, orr = ring[1][rp] * avg;
            const float c = (float) ceil;
            L[i] = ol > c ? c : (ol < -c ? -c : ol);
            R[i] = orr > c ? c : (orr < -c ? -c : orr);
            lw = (lw + 1) % cap;
            ++sampleIdx;
            worst = std::min (worst, (double) avg);
        }
        m.grDb.store ((float) linToDb (worst), std::memory_order_relaxed);
    }

    // ---- limiter at f = 2, 4 or 8 x the rate (p4) ----
    // The detector reads the input oversampled (keyOs): the frame's peak is the largest of its f high-rate samples (true-peak
    // mode: mmloud::TruePeak at rate * f over them, delay limiterTpDelay). Look-ahead, sliding minimum, average and release are
    // the base-rate ones of limit(), so the timing matches 1x. The delayed input is oversampled by an identical cascade
    // (satOs), so its high-rate samples at frame n are exactly the detector's samples at frame A = n - D - G - 1. The gain
    // ramps linearly over those samples from the previous frame's average to this one's (a staircase would leave steps that
    // the way down turns into overshoot). Every frame's raw gain covers its own and the previous frame's samples, so both
    // ends of the ramp are <= the raw gain of frame A and so is every point between: the oversampled output never exceeds
    // the ceiling. A final base-rate clip covers the down filter's small overshoot. Audio thread: no allocation.
    void limitOs (const float* p, float* L, float* R, int n, double rate, Meter& m, int f)
    {
        const int D = look;
        const bool tpm = limiterTruePeak (p);
        const int G = limiterTpDelay (p, rate);
        const double ceil = dbToLin (clampf (p[0], -24, 0)), inG = dbToLin (clampf (p[2], -12, 24));
        const double ceilT = tpm ? ceil * kTpMargin : ceil;
        const double rel = 1.0 - coef (clampf (p[1], 1, 2000), rate);
        const int cap = kMaxLat + 1;
        const int dqN = kMaxLook + 2;
        const float c = (float) ceil;
        float dl[8], dr[8], al[8], ar[8];
        double worst = 1.0;
        for (int i = 0; i < n; ++i)
        {
            const float xl = (float) (L[i] * inG), xr = (float) (R[i] * inG);
            keyOs[0].up (xl, f, dl);
            keyOs[1].up (xr, f, dr);
            double t = 0;
            if (tpm) for (int k = 0; k < f; ++k) t = std::max ({ t, tp[0].run (dl[k]), tp[1].run (dr[k]) });
            else for (int k = 0; k < f; ++k) t = std::max ({ t, std::fabs ((double) dl[k]), std::fabs ((double) dr[k]) });
            const double pk = std::max (t, prevPk); // this frame's raw gain also covers the previous frame (the gain ramp)
            prevPk = t;
            const double raw = pk > ceilT ? ceilT / pk : 1.0;
            relG = std::min (raw, relG + (1.0 - relG) * rel);
            const float g = (float) std::min (raw, relG);
            while (dqHead != dqTail)
            {
                const int last = (dqTail + dqN - 1) % dqN;
                if (dqVal[last] >= g) dqTail = last; else break;
            }
            dqIdx[dqTail] = sampleIdx; dqVal[dqTail] = g; dqTail = (dqTail + 1) % dqN;
            while (dqIdx[dqHead] < sampleIdx - D) dqHead = (dqHead + 1) % dqN;
            const float mn = dqVal[dqHead];
            sum += (double) mn - (double) mring[mw];
            mring[mw] = mn; mw = (mw + 1) % (D + 1);
            const float avg = (float) (sum / (double) (D + 1));
            ring[0][lw] = xl; ring[1][lw] = xr;
            const int rp = (lw + cap - D - G - 1) % cap;
            satOs[0].up (ring[0][rp], f, al);
            satOs[1].up (ring[1][rp], f, ar);
            for (int k = 0; k < f; ++k)
            {
                const float gk = osAvg + (avg - osAvg) * (float) (k + 1) / (float) f;
                const float ol = al[k] * gk, orr = ar[k] * gk;
                al[k] = ol > c ? c : (ol < -c ? -c : ol);
                ar[k] = orr > c ? c : (orr < -c ? -c : orr);
            }
            osAvg = avg;
            const float ol = satOs[0].down (al, f), orr = satOs[1].down (ar, f);
            L[i] = ol > c ? c : (ol < -c ? -c : ol);
            R[i] = orr > c ? c : (orr < -c ? -c : orr);
            lw = (lw + 1) % cap;
            ++sampleIdx;
            worst = std::min (worst, (double) avg);
        }
        m.grDb.store ((float) linToDb (worst), std::memory_order_relaxed);
    }

    // ---- delay ----
    // Synced: the time follows the tempo map per frame; a tempo change glides the read position (time constant 45 ms at any
    // rate: a short pitch bend, never a click). Unsynced keeps the 1.6.10 glide coefficient, so old projects are bit-identical.
    void delay (const float* p, float* L, float* R, int n, double rate, float* heavy, const TempoView* tv)
    {
        if (heavy == nullptr) return;
        const int len = std::min (kHeavyFrames, (int) (1.2 * rate) + 8);
        float* bl = heavy; float* br = heavy + kHeavyFrames;
        double tgt = clampf (p[0], 1, 1000) * 0.001 * rate;
        const float fb = clampf (p[1], 0, 0.95f);
        const float damp = (float) (1.0 - std::exp (-6.283185307179586 * clampf (p[2], 200, 20000) / rate));
        const bool pp = p[3] >= 0.5f;
        const bool sync = p[4] >= 0.5f && tv != nullptr;
        const double beats = noteBeats (p[5]);
        const double off = 0.01 * clampf (p[6], -50, 50); // right time = left time * (1 + off)
        const double maxT = 1.0 * rate;                   // 1000 ms, inside the 1.2 s buffer
        TempoCursor tc (sync ? *tv : TempoView { &kNoTempo, 1, 0 });
        double bpm = 0;
        const double a = sync ? 1.0 - std::exp (-1.0 / (0.045 * rate)) : 0.0005;
        if (sync) { bpm = tc.bpmAt (tv->pos0); tgt = std::clamp (beats * 60.0 / bpm * rate, 0.001 * rate, maxT); }
        if (dsm < 0) dsm = tgt;
        if (dsmR < 0) dsmR = std::min (tgt * (1.0 + off), maxT);
        for (int i = 0; i < n; ++i)
        {
            if (sync)
            {
                const double b = tc.bpmAt (tv->pos0 + i);
                if (b != bpm) { bpm = b; tgt = std::clamp (beats * 60.0 / bpm * rate, 0.001 * rate, maxT); }
            }
            dsm += (tgt - dsm) * a;
            double rpos = (double) dw - dsm;
            while (rpos < 0) rpos += len;
            const int i0 = (int) rpos;
            const float fr = (float) (rpos - i0);
            const int i1 = (i0 + 1) % len;
            const float dl = bl[i0] + (bl[i1] - bl[i0]) * fr;
            float dr;
            if (off == 0.0)
            {
                dsmR = dsm;
                dr = br[i0] + (br[i1] - br[i0]) * fr;
            }
            else
            {
                dsmR += (std::min (tgt * (1.0 + off), maxT) - dsmR) * a;
                double rr = (double) dw - dsmR;
                while (rr < 0) rr += len;
                const int j0 = (int) rr;
                const float fj = (float) (rr - j0);
                const int j1 = (j0 + 1) % len;
                dr = br[j0] + (br[j1] - br[j0]) * fj;
            }
            dampL += (dl - dampL) * damp; dampR += (dr - dampR) * damp;
            dampL = flush (dampL); dampR = flush (dampR);
            if (pp) { bl[dw] = flush (0.5f * (L[i] + R[i]) + fb * dampR); br[dw] = flush (fb * dampL); }
            else { bl[dw] = flush (L[i] + fb * dampL); br[dw] = flush (R[i] + fb * dampR); }
            L[i] = dl; R[i] = dr;
            dw = (dw + 1) % len;
        }
    }

    // ---- reverb (Schroeder/Freeverb topology: 8 damped combs and 4 allpasses per channel) ----
    // Appended controls: a mono pre-delay line feeds the combs and 8 early-reflection taps; the decay mode sets each comb's
    // feedback g = 10^(-3 * len / (rate * RT60)) (Schroeder 1962), so the undamped tail falls 60 dB in the set time; low/high
    // cut are 12 dB/oct Butterworth biquads on the wet output. With every appended control at its default the arithmetic is the
    // 1.6.10 reverb's, bit for bit.
    void reverb (const float* p, float* L, float* R, int n, double rate, float* heavy)
    {
        if (heavy == nullptr || rv.comb[0][0] == nullptr) return;
        const float size = clampf (p[0], 0, 1), width = clampf (p[2], 0, 1);
        const float feedback = 0.7f + 0.28f * size, d1 = 0.4f * clampf (p[1], 0, 1), d2 = 1.0f - d1;
        const float w1 = 0.5f * (1.0f + width), w2 = 0.5f * (1.0f - width);
        const int pre = std::clamp ((int) std::lround (clampf (p[3], 0, 200) * 0.001 * rate), 0, rv.preLen - 1);
        const bool decayMode = p[4] >= 0.2f;
        const float early = clampf (p[7], 0, 1), late = 1.0f - early;
        if (decayMode)
        {
            const float t60 = clampf (p[4], 0.2f, 20);
            if (t60 != rv.fbDecay || rate != rv.fbRate)
            {
                for (int ch = 0; ch < 2; ++ch)
                    for (int k = 0; k < kComb; ++k) rv.fb[ch][k] = (float) std::pow (10.0, -3.0 * rv.combLen[ch][k] / (rate * t60));
                rv.fbDecay = t60; rv.fbRate = rate;
            }
        }
        static const float eg[kEarly] = { 0.84f, 0.71f, -0.62f, 0.55f, -0.44f, 0.36f, -0.29f, 0.22f };
        constexpr float kEarlyGain = 0.35f / 0.015f; // the line holds the comb input scale (x 0.015)
        for (int i = 0; i < n; ++i)
        {
            float in = (L[i] + R[i]) * 0.015f;
            rv.pre[rv.preW] = in;
            float er[2] = { 0, 0 };
            if (pre > 0) in = rv.pre[(rv.preW - pre + rv.preLen) % rv.preLen];
            if (early > 0.0f)
                for (int ch = 0; ch < 2; ++ch)
                    for (int k = 0; k < kEarly; ++k)
                        er[ch] += eg[k] * rv.pre[(rv.preW - pre - rv.early[ch][k] + 2 * rv.preLen) % rv.preLen];
            if (++rv.preW >= rv.preLen) rv.preW = 0;
            float o[2] = { 0, 0 };
            for (int ch = 0; ch < 2; ++ch)
            {
                for (int k = 0; k < kComb; ++k)
                {
                    float* b = rv.comb[ch][k];
                    int& pos = rv.combPos[ch][k];
                    const float y = b[pos];
                    float& st = rv.store[ch][k];
                    st = flush (y * d2 + st * d1);
                    b[pos] = flush (in + st * (decayMode ? rv.fb[ch][k] : feedback));
                    if (++pos >= rv.combLen[ch][k]) pos = 0;
                    o[ch] += y;
                }
                for (int k = 0; k < kAp; ++k)
                {
                    float* b = rv.ap[ch][k];
                    int& pos = rv.apPos[ch][k];
                    const float bo = b[pos];
                    const float x = o[ch];
                    o[ch] = -x + bo;
                    b[pos] = flush (x + bo * 0.5f);
                    if (++pos >= rv.apLen[ch][k]) pos = 0;
                }
            }
            L[i] = 3.0f * (o[0] * w1 + o[1] * w2);
            R[i] = 3.0f * (o[1] * w1 + o[0] * w2);
            if (early > 0.0f)
            {
                const float el = kEarlyGain * (er[0] * w1 + er[1] * w2), erR = kEarlyGain * (er[1] * w1 + er[0] * w2);
                L[i] = late * L[i] + early * el;
                R[i] = late * R[i] + early * erR;
            }
        }
        if (p[5] >= 20.0f)
        {
            bq[0].highPass (clampf (p[5], 20, 1000), 0.7071067811865476, rate);
            bq[0].run (0, L, n); bq[0].run (1, R, n);
        }
        if (p[6] >= 1000.0f)
        {
            bq[1].lowPass (clampf (p[6], 1000, 20000), 0.7071067811865476, rate);
            bq[1].run (0, L, n); bq[1].run (1, R, n);
        }
    }

    // ---- chorus / flanger: modulated fractional delay (4-point Hermite read), one LFO, phase 0 at reset ----
    // Chorus: `voices` taps spread evenly over the LFO cycle, averaged, no feedback. Flanger: one tap with feedback.
    void modulation (bool flanger, const float* p, float* L, float* R, int n, double rate, float* heavy, const TempoView* tv)
    {
        if (heavy == nullptr) return;
        const int len = std::min (kHeavyFrames, (int) (0.06 * rate) + 8); // 50 ms + margin, inside the region reset() clears
        float* buf[2] = { heavy, heavy + kHeavyFrames };
        const double depth = clampf (p[1], 0, 10) * 0.001 * rate;
        const double base = (flanger ? clampf (p[2], 0.1f, 10) : clampf (p[2], 1, 40)) * 0.001 * rate;
        const float fb = flanger ? clampf (p[3], -0.95f, 0.95f) : 0.0f;
        const int voices = flanger ? 1 : std::clamp ((int) std::lround (p[3]), 1, 4);
        const double spread = 0.5 * clampf (p[4], 0, 1); // cycles
        const bool sync = p[5] >= 0.5f && tv != nullptr;
        const double beats = noteBeats (p[6]);
        TempoCursor tc (sync ? *tv : TempoView { &kNoTempo, 1, 0 });
        double inc = clampf (p[0], 0.01f, 10) / rate;
        const float norm = 1.0f / (float) voices;
        // One sin/cos per frame: every voice and the right channel are fixed phase offsets, applied as rotations.
        double rc[2][4], rs[2][4];
        for (int ch = 0; ch < 2; ++ch)
            for (int v = 0; v < voices; ++v)
            {
                const double off = 6.283185307179586 * ((double) v / voices + (ch == 1 ? spread : 0.0));
                rc[ch][v] = std::cos (off); rs[ch][v] = std::sin (off);
            }
        for (int i = 0; i < n; ++i)
        {
            if (sync) inc = tc.bpmAt (tv->pos0 + i) / (60.0 * beats) / rate;
            float* io[2] = { L + i, R + i };
            const double c0 = std::cos (6.283185307179586 * lfo), s0 = std::sin (6.283185307179586 * lfo);
            for (int ch = 0; ch < 2; ++ch)
            {
                float* b = buf[ch];
                float acc = 0.0f;
                for (int v = 0; v < voices; ++v)
                {
                    const double cv = c0 * rc[ch][v] - s0 * rs[ch][v]; // cos (lfo phase + offset)
                    const double d = std::max (3.0, base + depth * 0.5 * (1.0 - cv));
                    double rp = (double) cw - d;
                    if (rp < 0) rp += len;
                    const int i1 = (int) rp;
                    const float t = (float) (rp - i1);
                    const int i0 = (i1 + len - 1) % len, i2 = (i1 + 1) % len, i3 = (i1 + 2) % len;
                    const float y0 = b[i0], y1 = b[i1], y2 = b[i2], y3 = b[i3];
                    // Hermite (Catmull-Rom) interpolation
                    const float c1 = 0.5f * (y2 - y0), c2 = y0 - 2.5f * y1 + 2.0f * y2 - 0.5f * y3, c3 = 0.5f * (y3 - y0) + 1.5f * (y1 - y2);
                    acc += ((c3 * t + c2) * t + c1) * t + y1;
                }
                const float y = acc * norm;
                b[cw] = flush (*io[ch] + fb * y);
                *io[ch] = y;
            }
            if (++cw >= len) cw = 0;
            lfo += inc;
            if (lfo >= 1.0) lfo -= std::floor (lfo);
        }
    }

    // ---- saturation: drive -> (oversampled) shaper -> DC blocker (tube) -> output / auto gain -> tone tilt ----
    static float shape (int mode, float xf)
    {
        const double x = xf;
        switch (mode)
        {
            case 1: return (float) std::tanh (x);
            case 2: return (float) (x >= 0 ? std::tanh (x) : std::tanh (1.5 * x) / 1.5);
            case 3: return clampf (xf, -1.0f, 1.0f);
            default:
            {
                const double a = std::fabs (x);
                if (a <= 0.5) return xf;
                const double s = 0.5 + 0.5 * std::tanh ((a - 0.5) * 2.0);
                return (float) (x < 0 ? -s : s);
            }
        }
    }
    void saturate (const float* p, float* L, float* R, int n, double rate)
    {
        const int mode = std::clamp ((int) std::lround (p[0]), 0, 3);
        const double drive = dbToLin (clampf (p[1], 0, 36));
        const float tone = clampf (p[2], -12, 12);
        const double post = (p[4] >= 0.5f ? 1.0 / drive : 1.0) * dbToLin (clampf (p[3], -24, 24));
        const int os = satFactor (p);
        const double k = glideCoef (rate), dcR = dcPole (rate);
        float* io[2] = { L, R };
        const auto shaper = [mode] (float v) { return shape (mode, v); };
        for (int i = 0; i < n; ++i)
        {
            const double g = gDrive.next (drive, k), q = gPost.next (post, k);
            for (int ch = 0; ch < 2; ++ch)
            {
                const float x = (float) (io[ch][i] * g);
                const float y = satOs[ch].run (x, os, shaper);
                double z = y;
                if (mode == 2) { const double o = z - dcX[ch] + dcR * dcY[ch]; dcX[ch] = z; dcY[ch] = flushD (o); z = o; }
                io[ch][i] = (float) (z * q);
            }
        }
        if (tone != 0.0f)
        {
            bq[0].lowShelf (1000.0, -0.5 * tone, 0.7071067811865476, rate);
            bq[1].highShelf (1000.0, 0.5 * tone, 0.7071067811865476, rate);
            for (int ch = 0; ch < 2; ++ch) { bq[0].run (ch, io[ch], n); bq[1].run (ch, io[ch], n); }
        }
    }

    // ---- amp (type 18): tightness high-pass -> gain -> oversampled asymmetric valve-style shaper -> DC block -> tone stack -> level ----
    // p0 voicing 0 clean / 1 crunch / 2 lead / 3 bass DI, p1 gain dB 0..48, p2 bass, p3 mid, p4 treble (dB -12..12), p5 tightness Hz
    // 20..400, p6 level dB -24..12, p7 oversampling 1/2/4/8. Original design (no model of any named amplifier, no third-party code).
    static float ampShape (int voicing, float xf)
    {
        const double x = xf;
        switch (voicing)
        {
            case 0: return (float) (x >= 0 ? std::tanh (0.8 * x) / 0.8 : std::tanh (0.7 * x) / 0.7) * 0.8f;     // clean: gentle, small asymmetry
            case 2: return (float) (x >= 0 ? std::tanh (3.0 * x) : std::tanh (1.8 * x) / 1.8 * 1.0);          // lead: hard, strongly asymmetric
            case 3: return (float) (std::tanh (1.2 * x) * 0.9 + 0.1 * clampf (xf, -1.0f, 1.0f));              // bass DI: firm, nearly symmetric
            default: return (float) (x >= 0 ? std::tanh (1.6 * x) : std::tanh (1.2 * x) / 1.2 * 1.0);         // crunch
        }
    }
    void amp (const float* p, float* L, float* R, int n, double rate, int os)
    {
        const int voicing = std::clamp ((int) std::lround (p[0]), 0, 3);
        const double gain = dbToLin (clampf (p[1], 0, 48));
        const double lvl = dbToLin (clampf (p[6], -24, 12));
        // lead voicing is hotter after the shaper; keep the level knob meaning "output" across voicings
        const double makeup = voicing == 2 ? 0.7 : (voicing == 0 ? 1.0 : 0.85);
        const double k = glideCoef (rate), dcR = dcPole (rate);
        bq[0].highPass (clampf (p[5], 20, 400), 0.7071067811865476, rate);
        bq[1].lowShelf (120.0, clampf (p[2], -12, 12), 0.7071067811865476, rate);
        bq[2].peak (700.0, clampf (p[3], -12, 12), 0.8, rate);
        bq[3].highShelf (3200.0, clampf (p[4], -12, 12), 0.7071067811865476, rate);
        float* io[2] = { L, R };
        const auto shaper = [voicing] (float v) { return ampShape (voicing, v); };
        for (int i = 0; i < n; ++i)
        {
            const double g = gDrive.next (gain, k), q = gPost.next (lvl * makeup, k);
            for (int ch = 0; ch < 2; ++ch)
            {
                const float hp = bq[0].tick (ch, io[ch][i]);
                const float y = satOs[ch].run ((float) (hp * g), os, shaper);
                const double o = (double) y - dcX[ch] + dcR * dcY[ch];
                dcX[ch] = y; dcY[ch] = flushD (o);
                io[ch][i] = (float) (o * q);
            }
        }
        for (int ch = 0; ch < 2; ++ch) { bq[1].run (ch, io[ch], n); bq[2].run (ch, io[ch], n); bq[3].run (ch, io[ch], n); }
    }

    // ---- cabinet (type 19): synthesised speaker voicing (minimum phase IIR, no impulse response, no latency) ----
    // p0 model 0 open 1x12 / 1 combo 2x12 / 2 closed 4x12 / 3 bass 1x15 / 4 bass 8x10, p1 mic brightness dB -6..6, p2 level dB -24..12.
    void cabinet (const float* p, float* L, float* R, int n, double rate)
    {
        struct V { double hp, res, resDb, up, upDb, lp; };
        static constexpr V v[5] = { { 90, 130, 3.0, 2800, 4.0, 5600 }, { 80, 115, 3.5, 2500, 4.5, 5200 }, { 75, 105, 4.0, 2200, 5.0, 4800 },
                                    { 45, 70, 3.0, 1400, 3.0, 4200 }, { 40, 85, 2.5, 1800, 3.5, 5000 } };
        const V& m = v[std::clamp ((int) std::lround (p[0]), 0, 4)];
        bq[0].highPass (m.hp, 0.7071067811865476, rate);
        bq[1].peak (m.res, m.resDb, 1.2, rate);
        bq[2].peak (m.up, m.upDb + clampf (p[1], -6, 6), 1.0, rate);
        bq[3].lowPass (m.lp, 0.7071067811865476, rate);
        cabLp2.lowPass (m.lp * 1.15, 0.7071067811865476, rate);
        const double k = glideCoef (rate), lvl = dbToLin (clampf (p[2], -24, 12));
        float* io[2] = { L, R };
        for (int ch = 0; ch < 2; ++ch)
        {
            bq[0].run (ch, io[ch], n); bq[1].run (ch, io[ch], n); bq[2].run (ch, io[ch], n); bq[3].run (ch, io[ch], n); cabLp2.run (ch, io[ch], n);
        }
        for (int i = 0; i < n; ++i)
        {
            const float g = (float) gPost.next (lvl, k);
            L[i] *= g; R[i] *= g;
        }
    }

    // ---- utility: the stereo-width maths match src/shared/music/stereoWidth.ts applyStereoWidth exactly (double) ----
    void utility (const float* p, float* L, float* R, int n, double rate)
    {
        const double gain = p[0] <= -100.0f ? 0.0 : dbToLin (clampf (p[0], -100, 24));
        const double bal = (double) clampf (p[1], -100, 100) / 100.0;
        const double gl = gain * (bal > 0 ? 1.0 - bal : 1.0), gr = gain * (bal < 0 ? 1.0 + bal : 1.0);
        const double w = (double) clampf (p[2], 0, 200) / 100.0;
        const bool invL = p[3] >= 0.5f, invR = p[4] >= 0.5f, mono = p[5] >= 0.5f, swapLR = p[6] >= 0.5f, dc = p[7] >= 0.5f;
        const double k = glideCoef (rate), dcR = dcPole (rate);
        for (int i = 0; i < n; ++i)
        {
            double l = invL ? -L[i] : L[i];
            double r = invR ? -R[i] : R[i];
            if (swapLR) std::swap (l, r);
            if (dc)
            {
                const double ol = l - dcX[0] + dcR * dcY[0], orr = r - dcX[1] + dcR * dcY[1];
                dcX[0] = l; dcX[1] = r; dcY[0] = flushD (ol); dcY[1] = flushD (orr);
                l = ol; r = orr;
            }
            const double ws = gWidth.next (w, k);
            if (mono) { const double m = 0.5 * (l + r); l = m; r = m; }
            else
            {
                const double mid = 0.5 * (l + r);
                const double side = 0.5 * (l - r) * ws;
                l = mid + side;
                r = mid - side;
            }
            const double a = gLeft.next (gl, k), b = gRight.next (gr, k);
            L[i] = (float) (l * a);
            R[i] = (float) (r * b);
        }
    }
};

// ---- insert chain -------------------------------------------------------------------------------------------------------
// Control thread writes the atomics; the audio thread reads one snapshot per process() call.
struct InsertParams
{
    std::atomic<uint8_t> type { 0 };
    std::atomic<bool> bypass { false };
    std::atomic<float> mix { 1.0f };
    std::atomic<float> p[kParams];
    std::atomic<float*> heavy { nullptr };
    // Convolution reverb (control thread owns both, see Engine::attachConv): the convolver for the current IR, the previous
    // one while the audio thread crossfades away from it.
    // A new `conv` pointer is what starts the crossfade (identity only; the control thread stores convOld before conv).
    std::atomic<mmconv::Convolver*> conv { nullptr };
    std::atomic<mmconv::Convolver*> convOld { nullptr };
    Meter meter;
    InsertParams() { for (auto& v : p) v.store (0.0f); }
};

// MX5a: gain reduction (dB, <= 0) a strip shows for one position. 0 for an empty or bypassed position (a bypassed insert is not
// processed, so its last value would be stale). Control thread; one relaxed load of the existing atomic, no new audio-thread work.
inline float insertGrDb (const InsertParams& ip)
{
    if (ip.type.load (std::memory_order_relaxed) == 0 || ip.bypass.load (std::memory_order_relaxed)) return 0.0f;
    const float g = ip.meter.grDb.load (std::memory_order_relaxed);
    return (g < 0.0f && g > -200.0f) ? g : (g <= -200.0f ? -200.0f : 0.0f); // also maps NaN to 0
}

// Latency (frames) of one live position from its current type and parameters. Control thread (PDC sums).
inline int insertLatency (const InsertParams& ip, double rate)
{
    const auto t = (FxType) ip.type.load();
    if (t != FxType::Limiter && t != FxType::Gate && t != FxType::Saturation && t != FxType::ConvReverb && t != FxType::Multiband
        && t != FxType::Compressor && t != FxType::Hardware) return 0;
    float p[kParams];
    for (int j = 0; j < kParams; ++j) p[j] = ip.p[j].load (std::memory_order_relaxed);
    return latencyFor (t, p, rate);
}

// External key (sidechain) input of one chain position for one block: n frames each, valid for the call; null = none
// connected (the processor then keys from its own input). Filled by the audio thread (routing: DAW-GAP-SC2), already
// delay-compensated against the chain's input.
struct KeyIn
{
    const float* l = nullptr;
    const float* r = nullptr;
};

// Automated values of a chain for one call (built-in parameter automation, 3589g): for position k, parameter j is taken from
// p[k][j] instead of the control-thread atomic when bit j of mask[k] is set, and the dry/wet (0..1) from mix[k] when bit k of
// mixOn is set. Values are in the parameter's own unit, already range-checked by the control side. Audio thread, stack only.
struct ChainAuto
{
    uint32_t mask[kMaxInserts] = {};
    uint32_t mixOn = 0;
    float p[kMaxInserts][kParams];
    float mix[kMaxInserts];
};

class Chain
{
public:
    InsertParams ins[kMaxInserts];

    bool active() const
    {
        for (auto& i : ins) if (i.type.load (std::memory_order_relaxed) != 0) return true;
        return false;
    }

    // Audio thread: runs every insert in order on L/R in place.
    // MX-0 cp5: control thread asks for a state flush after the node was muted for bad output; the audio thread clears the
    // processors (so a NaN in a filter/delay state is gone) and every insert fades back in from dry.
    std::atomic<bool> flush { false };

    // Device view for hardware inserts (the engine's; set once by the control thread before any render, null = none).
    const HwIo* hw = nullptr;

    // keys: null, or kMaxInserts entries (one per position). tv: the graph's tempo map at this block, or null.
    // au: automated parameter / dry-wet values for this call, or null (the atomics only).
    void process (float* L, float* R, int n, double rate, const KeyIn* keys = nullptr, const TempoView* tv = nullptr, const ChainAuto* au = nullptr)
    {
        if (flush.exchange (false, std::memory_order_acq_rel))
            for (int k = 0; k < kMaxInserts; ++k)
            {
                auto& st = state[k];
                bindConv (st, ins[k]);
                if (st.type != FxType::None) st.fx.reset (st.type, rate, ins[k].heavy.load (std::memory_order_acquire));
                st.type = FxType::None; st.wet = 0; st.idle = false; st.dryW = 0; st.hwW = 0; st.hwFill = 0;
                std::memset (st.dry, 0, sizeof (st.dry));
            }
        // Hardware inserts: which frame of the device chunk this call starts at. Every call of the chunk covers the next frames
        // (grid pieces), counted here for the whole chain, so a position that skips a call (bypassed) still reads the right frames.
        int hwAt = 0;
        if (hw != nullptr)
        {
            const uint64_t ch = hw->chunk.load (std::memory_order_acquire);
            if (ch != hwChunk) { hwChunk = ch; hwCursor = 0; }
            hwAt = hwCursor;
            if (ch != 0) hwCursor = std::min (hwCursor + n, kMaxBlockDsp); // bounded: a chunk never holds more frames
        }
        for (int k = 0; k < kMaxInserts; ++k)
        {
            auto& ip = ins[k];
            auto& st = state[k];
            const int raw = ip.type.load (std::memory_order_relaxed);
            auto t = typeKnown (raw) ? (FxType) raw : FxType::None;
            // Click-free removal: an insert that was audible keeps running with its last parameters while its wet level
            // glides to 0, and only then is it dropped.
            const bool removing = t == FxType::None && st.type != FxType::None && st.wet > 0.0f;
            if (t == FxType::None && ! removing) { st.wet = 0; st.idle = false; st.type = FxType::None; continue; }
            float p[kParams];
            float* heavy = ip.heavy.load (std::memory_order_acquire);
            if (removing)
            {
                t = st.type;
                for (int j = 0; j < kParams; ++j) p[j] = st.lastP[j];
            }
            else
            {
                for (int j = 0; j < kParams; ++j) p[j] = ip.p[j].load (std::memory_order_relaxed);
                if (au != nullptr && au->mask[k] != 0)
                    for (int j = 0; j < kParams; ++j)
                        if ((au->mask[k] >> j) & 1u) p[j] = au->p[k][j];
                for (int j = 0; j < kParams; ++j) st.lastP[j] = p[j];
            }
            if (needsHeavy (t) && heavy == nullptr) continue; // no buffer attached: pass through
            if (needsConv (t)) bindConv (st, ip);
            const bool autoMix = au != nullptr && ((au->mixOn >> k) & 1u) != 0;
            const float mix = clampf (autoMix ? au->mix[k] : ip.mix.load (std::memory_order_relaxed), 0, 1);
            const float target = removing ? 0.0f : (ip.bypass.load (std::memory_order_relaxed) ? 0.0f : mix);
            const int lat = latencyFor (t, p, rate);
            // A newly added insert fades in from dry (wet 0); a replaced one switches type at its target level. A limiter
            // starts at its target level too: fading it in from dry would let the unlimited input past the ceiling (a fresh
            // offline render or a flush sets every chain up anew, so the first 256 frames of an export were over it). Both
            // paths start from silence for the limiter's latency, so nothing clicks.
            if (st.type != t) { const bool added = st.type == FxType::None && t != FxType::Limiter; st.type = t; st.wet = added ? 0.0f : target; st.idle = false; st.dryW = 0; st.hwW = 0; st.hwFill = 0; std::memset (st.dry, 0, sizeof (st.dry)); }
            const bool hwType = t == FxType::Hardware;
            if (target == 0.0f && st.wet == 0.0f)
            {
                if (! st.idle) { st.fx.reset (t, rate, heavy); st.idle = true; }
                if (lat > 0) { if (hwType) delayDryHw (st, heavy, L, R, n, lat); else delayDry (st, L, R, n, lat); } // a bypassed limiter keeps its latency
                ip.meter.grDb.store (0.0f, std::memory_order_relaxed);
                continue;
            }
            st.idle = false;
            // dry copy (delayed by the processor's latency so dry and wet stay aligned)
            const bool blend = target != 1.0f || st.wet != 1.0f;
            if (blend)
            {
                std::memcpy (dryL, L, sizeof (float) * (size_t) n);
                std::memcpy (dryR, R, sizeof (float) * (size_t) n);
                if (lat > 0) { if (hwType) delayDryHw (st, heavy, dryL, dryR, n, lat); else delayDry (st, dryL, dryR, n, lat); }
            }
            st.fx.io = hw; st.fx.hwAt = hwAt;
            st.fx.process (t, p, L, R, n, rate, heavy, ip.meter, keys != nullptr ? keys[k].l : nullptr, keys != nullptr ? keys[k].r : nullptr, tv);
            if (blend)
            {
                for (int i = 0; i < n; ++i)
                {
                    if (st.wet != target)
                    {
                        const float d = target - st.wet;
                        st.wet = d > kSlew ? st.wet + kSlew : (d < -kSlew ? st.wet - kSlew : target);
                    }
                    if (st.wet == 1.0f) continue; // exactly the wet signal, so output does not depend on where the block ended
                    L[i] = dryL[i] + (L[i] - dryL[i]) * st.wet;
                    R[i] = dryR[i] + (R[i] - dryR[i]) * st.wet;
                }
            }
        }
    }

private:
    struct St
    {
        Fx fx;
        FxType type = FxType::None;
        float wet = 0;
        bool idle = false;
        float dry[2][kMaxLat + 1] = {};
        float lastP[kParams] = {};
        int dryW = 0;
        int hwW = 0, hwFill = 0; // hardware insert dry ring in the heavy buffer (delayDryHw)
    };
    St state[kMaxInserts];
    float dryL[kMaxBlockDsp], dryR[kMaxBlockDsp];
    uint64_t hwChunk = 0; // device chunk hwCursor counts in (HwIo::chunk)
    int hwCursor = 0;     // frames of that chunk already processed by this chain

    // Hardware insert dry line: round trips are longer than the St::dry line (kMaxLat), so it lives in the insert's heavy
    // buffer, [0, kHwRing) per channel. Frames older than what was written since the type was set read as silence.
    static void delayDryHw (St& st, float* heavy, float* L, float* R, int n, int lat)
    {
        float* a = heavy;
        float* b = heavy + kHeavyFrames;
        for (int i = 0; i < n; ++i)
        {
            a[st.hwW] = L[i]; b[st.hwW] = R[i];
            if (st.hwFill < kHwRing) ++st.hwFill;
            const int rp = (st.hwW + kHwRing - lat) % kHwRing;
            const bool valid = lat < st.hwFill;
            L[i] = valid ? a[rp] : 0.0f; R[i] = valid ? b[rp] : 0.0f;
            st.hwW = (st.hwW + 1) % kHwRing;
        }
    }

    static void bindConv (St& st, InsertParams& ip)
    {
        // conv first: a new conv (stored last by the control thread) guarantees convOld is already the IR it replaced
        mmconv::Convolver* c = ip.conv.load (std::memory_order_acquire);
        mmconv::Convolver* old = ip.convOld.load (std::memory_order_acquire);
        st.fx.bindConv (c, old);
    }

    static void delayDry (St& st, float* L, float* R, int n, int lat)
    {
        const int cap = kMaxLat + 1;
        for (int i = 0; i < n; ++i)
        {
            st.dry[0][st.dryW] = L[i]; st.dry[1][st.dryW] = R[i];
            const int rp = (st.dryW + cap - lat) % cap;
            L[i] = st.dry[0][rp]; R[i] = st.dry[1][rp];
            st.dryW = (st.dryW + 1) % cap;
        }
    }
};
} // namespace mmdsp
