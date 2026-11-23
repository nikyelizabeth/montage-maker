// Headless tests for the built-in processors (src/Dsp.h, task DAW-C8). No JUCE, no device.
//   mm-dsp-test.exe   runs every test, exit code 0 = all passed
// Fixtures are deterministic (sines, impulses, a fixed xorshift noise). Tolerances are stated at each check.
// A counting global operator new proves that render() with insert chains active allocates nothing.
#include "../src/RtEngine.h"
#include "../src/ConvIr.h"
#include "../src/Convolver.h"

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <new>

static thread_local bool gRtGuard = false;
static std::atomic<long> gAllocs { 0 };

void* operator new (std::size_t n)
{
    if (gRtGuard) gAllocs.fetch_add (1);
    if (void* p = std::malloc (n ? n : 1)) return p;
    throw std::bad_alloc();
}
void operator delete (void* p) noexcept { std::free (p); }
void operator delete (void* p, std::size_t) noexcept { std::free (p); }

static int gFailed = 0;
#define CHECK(cond, msg) do { if (! (cond)) { std::printf ("  FAIL: %s (%s:%d)\n", msg, __FILE__, __LINE__); ++gFailed; } } while (0)
#define CHECK_NEAR(a, b, tol, msg) do { const double _a = (a), _b = (b); if (! (std::fabs (_a - _b) <= (tol))) { std::printf ("  FAIL: %s: got %.5f expected %.5f +-%.5f (%s:%d)\n", msg, _a, _b, (double) (tol), __FILE__, __LINE__); ++gFailed; } } while (0)

using namespace mmdsp;
using mmrt::Engine;
using mmrt::Controller;
using mmrt::GraphSpec;
using mmrt::TrackSpec;
using mmrt::Clip;
using mmrt::Source;
using mmrt::InsertSpec;
static const double kRate = 48000.0;

struct Buf { std::vector<float> l, r; };

static Buf sineBuf (double f, double amp, int n)
{
    Buf b; b.l.resize ((size_t) n); b.r.resize ((size_t) n);
    for (int i = 0; i < n; ++i) b.l[(size_t) i] = b.r[(size_t) i] = (float) (amp * std::sin (6.283185307179586 * f * i / kRate));
    return b;
}

// Runs one processor over the buffer in blocks of `block` (default params, then `set`).
static void run (FxType t, const std::vector<std::pair<int, float>>& set, Buf& b, int block = 512)
{
    static std::vector<float> heavyStore;
    heavyStore.assign ((size_t) kHeavyFrames * 2, 0.0f);
    Fx fx; Meter m;
    float p[kParams];
    defaultParams (t, p);
    for (auto& [i, v] : set) p[i] = v;
    const int n = (int) b.l.size();
    for (int o = 0; o < n; o += block)
        fx.process (t, p, b.l.data() + o, b.r.data() + o, std::min (block, n - o), kRate, needsHeavy (t) ? heavyStore.data() : nullptr, m);
}

static double rmsDb (const std::vector<float>& v, int from, int to)
{
    double s = 0;
    for (int i = from; i < to; ++i) s += (double) v[(size_t) i] * v[(size_t) i];
    return 10.0 * std::log10 (s / (to - from) + 1e-30);
}
static double gainDb (FxType t, const std::vector<std::pair<int, float>>& set, double f, double amp = 0.1)
{
    Buf b = sineBuf (f, amp, 48000);
    run (t, set, b);
    return rmsDb (b.l, 24000, 48000) - rmsDb (sineBuf (f, amp, 48000).l, 24000, 48000);
}

static void testEq()
{
    std::printf ("eq response\n");
    // band 2 peak +6 dB at 1 kHz, Q 1; the other bands flat
    const std::vector<std::pair<int, float>> pk = { { 3, 1000 }, { 4, 6 }, { 5, 1 } };
    CHECK_NEAR (gainDb (FxType::Eq, pk, 1000), 6.0, 0.1, "peak centre +6 dB");
    CHECK_NEAR (gainDb (FxType::Eq, pk, 50), 0.0, 0.3, "peak leaves 50 Hz alone");
    CHECK_NEAR (gainDb (FxType::Eq, pk, 10000), 0.0, 0.3, "peak leaves 10 kHz alone");
    CHECK_NEAR (gainDb (FxType::Eq, pk, 707), 3.96, 0.2, "peak skirt half an octave below (regression value of the RBJ peaking filter, Q 1)");
    const std::vector<std::pair<int, float>> ls = { { 0, 200 }, { 1, 6 } };
    CHECK_NEAR (gainDb (FxType::Eq, ls, 30), 6.0, 0.3, "low shelf +6 dB below");
    CHECK_NEAR (gainDb (FxType::Eq, ls, 5000), 0.0, 0.2, "low shelf flat above");
    const std::vector<std::pair<int, float>> hs = { { 9, 6000 }, { 10, -6 } };
    CHECK_NEAR (gainDb (FxType::Eq, hs, 18000), -6.0, 0.5, "high shelf -6 dB above");
    CHECK_NEAR (gainDb (FxType::Eq, hs, 500), 0.0, 0.2, "high shelf flat below");
    CHECK_NEAR (gainDb (FxType::Eq, {}, 1234), 0.0, 0.01, "default EQ is flat");
}

static void testPass()
{
    std::printf ("high/low pass\n");
    CHECK_NEAR (gainDb (FxType::HighPass, { { 0, 1000 }, { 1, 24 } }, 1000), -3.0, 0.3, "HP cutoff is -3 dB");
    CHECK_NEAR (gainDb (FxType::HighPass, { { 0, 1000 }, { 1, 24 } }, 125), -72.0, 6.0, "HP 24 dB/oct three octaves below");
    CHECK_NEAR (gainDb (FxType::HighPass, { { 0, 1000 }, { 1, 24 } }, 10000), 0.0, 0.1, "HP passband");
    CHECK_NEAR (gainDb (FxType::LowPass, { { 0, 1000 }, { 1, 12 } }, 1000), -3.0, 0.3, "LP cutoff is -3 dB");
    CHECK_NEAR (gainDb (FxType::LowPass, { { 0, 1000 }, { 1, 12 } }, 8000), -36.0, 3.0, "LP 12 dB/oct three octaves above");
    CHECK_NEAR (gainDb (FxType::LowPass, { { 0, 1000 }, { 1, 48 } }, 2000), -48.0, 4.0, "LP 48 dB/oct one octave above");
    CHECK_NEAR (gainDb (FxType::LowPass, { { 0, 1000 }, { 1, 24 } }, 100), 0.0, 0.1, "LP passband");
}

static double peakDb (const std::vector<float>& v, int from, int to)
{
    float p = 0; for (int i = from; i < to; ++i) p = std::max (p, std::fabs (v[(size_t) i]));
    return 20.0 * std::log10 (p + 1e-12);
}

static void testCompressor()
{
    std::printf ("compressor curve\n");
    // threshold -20, ratio 4, hard knee, fast attack, slow release: steady peak -8 dBFS -> -20 + 12/4 = -17 dBFS
    const std::vector<std::pair<int, float>> c = { { 0, -20 }, { 1, 4 }, { 2, 0.05f }, { 3, 800 }, { 4, 0 }, { 5, 0 } };
    Buf b = sineBuf (500, std::pow (10.0, -8.0 / 20), 48000);
    run (FxType::Compressor, c, b);
    CHECK_NEAR (peakDb (b.l, 24000, 48000), -17.0, 0.5, "above threshold: 4:1 curve");
    Buf q = sineBuf (500, std::pow (10.0, -30.0 / 20), 48000);
    run (FxType::Compressor, c, q);
    CHECK_NEAR (peakDb (q.l, 24000, 48000), -30.0, 0.05, "below threshold: untouched");
    // makeup +6
    auto c2 = c; c2[5].second = 6;
    Buf m = sineBuf (500, std::pow (10.0, -30.0 / 20), 48000);
    run (FxType::Compressor, c2, m);
    CHECK_NEAR (peakDb (m.l, 24000, 48000), -24.0, 0.1, "makeup gain");
    // soft knee 12 dB: at the threshold the reduction is (1/R - 1)*(K/2)^2/(2K) = -0.75*36/24 = -1.125 dB
    auto c3 = c; c3[4].second = 12;
    Buf k = sineBuf (500, std::pow (10.0, -20.0 / 20), 48000);
    run (FxType::Compressor, c3, k);
    CHECK_NEAR (peakDb (k.l, 24000, 48000), -21.125, 0.4, "soft knee at the threshold");
    // attack: the first millisecond is mostly unreduced with a slow attack
    auto c4 = c; c4[2].second = 50;
    Buf a = sineBuf (500, std::pow (10.0, -8.0 / 20), 48000);
    run (FxType::Compressor, c4, a);
    CHECK (peakDb (a.l, 0, 96) > -9.5, "slow attack lets the start through");
}

static void testLimiter()
{
    std::printf ("limiter ceiling and latency\n");
    const float ceilDb = -3.0f;
    const double ceil = std::pow (10.0, ceilDb / 20.0);
    // loud sine, loud bursts, an 8x impulse, hard stereo difference; then a quiet part
    Buf b; b.l.assign (96000, 0.0f); b.r.assign (96000, 0.0f);
    uint32_t x = 12345;
    for (int i = 0; i < 96000; ++i)
    {
        x ^= x << 13; x ^= x >> 17; x ^= x << 5;
        const double nz = ((double) (x & 0xffff) / 32768.0 - 1.0);
        double v = 2.0 * std::sin (6.283185307179586 * 220.0 * i / kRate);
        if (i % 20000 > 15000) v += 3.0 * nz;
        b.l[(size_t) i] = (float) v;
        b.r[(size_t) i] = (float) (-0.6 * v + 1.0 * nz);
    }
    b.l[50000] = 8.0f; b.r[60000] = -9.0f;
    for (int i = 70000; i < 96000; ++i) { b.l[(size_t) i] = 0.1f * (float) std::sin (0.05 * i); b.r[(size_t) i] = 0.0f; }
    Buf ref = b;
    run (FxType::Limiter, { { 0, ceilDb }, { 1, 5 } }, b, 257);
    float pk = 0;
    for (size_t i = 0; i < b.l.size(); ++i) pk = std::max ({ pk, std::fabs (b.l[i]), std::fabs (b.r[i]) });
    CHECK ((double) pk <= ceil * (1.0 + 1e-6), "output never exceeds the ceiling");
    CHECK ((double) pk > ceil * 0.97, "output reaches the ceiling (not over-limited)");
    // quiet material after recovery passes unchanged apart from the look-ahead delay
    const int D = limiterLook (kRate);
    double err = 0;
    for (int i = 90000; i < 96000; ++i) err = std::max (err, (double) std::fabs (b.l[(size_t) i] - ref.l[(size_t) (i - D)]));
    CHECK (err < 1e-6, "below the ceiling the signal is untouched (delayed by the look-ahead)");
    CHECK (latencyFor (FxType::Limiter, kRate) == D && D == 72, "limiter latency is 1.5 ms (72 frames at 48 kHz)");
    CHECK (latencyFor (FxType::Eq, kRate) == 0, "eq has no latency");
}

static void testGate()
{
    std::printf ("gate\n");
    const std::vector<std::pair<int, float>> g = { { 0, -40 }, { 1, 100 }, { 2, 0.5f }, { 3, 50 }, { 4, 20 }, { 5, -60 } };
    Buf quiet = sineBuf (500, std::pow (10.0, -60.0 / 20), 48000);
    run (FxType::Gate, g, quiet);
    CHECK (peakDb (quiet.l, 24000, 48000) < -100.0, "signal below the threshold is gated down by about the range");
    Buf loud = sineBuf (500, std::pow (10.0, -20.0 / 20), 48000);
    run (FxType::Gate, g, loud);
    CHECK_NEAR (peakDb (loud.l, 24000, 48000), -20.0, 0.1, "signal above the threshold passes");
    // expander (ratio 2): 10 dB under the threshold the output is 10 dB lower still
    auto e = g; e[1].second = 2; e[5].second = -90;
    Buf mid = sineBuf (500, std::pow (10.0, -50.0 / 20), 48000);
    run (FxType::Gate, e, mid);
    CHECK_NEAR (peakDb (mid.l, 36000, 48000), -60.0, 2.0, "expander 2:1 below the threshold");
}

static void testDelay()
{
    std::printf ("delay tail\n");
    Buf b; b.l.assign (96000, 0.0f); b.r.assign (96000, 0.0f);
    b.l[0] = 1.0f;
    run (FxType::Delay, { { 0, 100 }, { 1, 0.5f }, { 2, 20000 }, { 3, 0 } }, b);
    CHECK_NEAR (b.l[4800], 1.0, 1e-4, "first echo at 100 ms");
    double before = 0; for (int i = 0; i < 4799; ++i) before = std::max (before, (double) std::fabs (b.l[(size_t) i]));
    CHECK (before < 1e-6, "silence before the first echo");
    double second = 0; for (int i = 9500; i < 9900; ++i) second = std::max (second, (double) std::fabs (b.l[(size_t) i]));
    CHECK (second > 0.4 && second < 0.51, "second echo is about the feedback level");
    double tail = 0; for (int i = 90000; i < 96000; ++i) tail = std::max (tail, (double) std::fabs (b.l[(size_t) i]));
    CHECK (tail < 1e-3, "echoes decay away");
    // ping-pong: first echo on the left, second on the right
    Buf pp; pp.l.assign (48000, 0.0f); pp.r.assign (48000, 0.0f);
    pp.l[0] = 1.0f;
    run (FxType::Delay, { { 0, 100 }, { 1, 0.5f }, { 2, 20000 }, { 3, 1 } }, pp);
    CHECK (std::fabs (pp.l[4800]) > 0.4 && std::fabs (pp.r[4800]) < 1e-6, "ping-pong first echo left");
    double r2 = 0; for (int i = 9500; i < 9900; ++i) r2 = std::max (r2, (double) std::fabs (pp.r[(size_t) i]));
    CHECK (r2 > 0.1, "ping-pong second echo right");
}

static void testReverb()
{
    std::printf ("reverb tail\n");
    auto tailDb = [] (float size, int from, int to) {
        Buf b; b.l.assign (192000, 0.0f); b.r.assign (192000, 0.0f);
        b.l[0] = 1.0f;
        run (FxType::Reverb, { { 0, size }, { 1, 0.3f }, { 2, 1 } }, b);
        for (float v : b.l) if (! std::isfinite (v)) return 999.0;
        return rmsDb (b.l, from, to);
    };
    const double early = tailDb (0.5f, 2000, 12000);
    CHECK (early > -70.0, "reverb has an early tail");
    CHECK (tailDb (0.5f, 140000, 150000) < early - 20.0, "tail decays");
    CHECK (tailDb (0.9f, 60000, 70000) > tailDb (0.1f, 60000, 70000) + 10.0, "bigger room rings longer");
    CHECK (tailDb (0.9f, 180000, 192000) < -50.0, "tail is finite even for a big room");
}

// ---- insert chain: bypass, dry/wet, latency alignment, engine integration ----
static void testChain()
{
    std::printf ("insert chain: bypass, dry/wet, determinism, no allocation\n");
    // dry/wet 50 % with a 100 Hz low pass on 5 kHz -> about half the amplitude
    {
        Chain ch;
        ch.ins[0].type.store ((uint8_t) FxType::LowPass);
        float p[kParams]; defaultParams (FxType::LowPass, p);
        p[0] = 100; p[1] = 48;
        for (int i = 0; i < kParams; ++i) ch.ins[0].p[i].store (p[i]);
        ch.ins[0].mix.store (0.5f);
        Buf b = sineBuf (5000, 0.5, 48000);
        for (int o = 0; o < 48000; o += 480) ch.process (b.l.data() + o, b.r.data() + o, 480, kRate);
        CHECK_NEAR (peakDb (b.l, 40000, 48000), 20.0 * std::log10 (0.25), 0.2, "50 % dry/wet");
        // bypass: after the glide the signal is the dry signal bit for bit
        ch.ins[0].bypass.store (true);
        Buf c = sineBuf (5000, 0.5, 48000);
        for (int o = 0; o < 48000; o += 480) ch.process (c.l.data() + o, c.r.data() + o, 480, kRate);
        Buf ref = sineBuf (5000, 0.5, 48000);
        CHECK (std::memcmp (c.l.data() + 24000, ref.l.data() + 24000, 24000 * 4) == 0, "bypassed insert is bit-exact dry");
    }
    // a bypassed limiter keeps its latency, and dry/wet stays aligned with the wet path
    {
        Chain ch;
        ch.ins[0].type.store ((uint8_t) FxType::Limiter);
        float p[kParams]; defaultParams (FxType::Limiter, p);
        for (int i = 0; i < kParams; ++i) ch.ins[0].p[i].store (p[i]);
        ch.ins[0].mix.store (0.5f);
        Buf b; b.l.assign (4800, 0.0f); b.r.assign (4800, 0.0f); b.l[1000] = 0.1f;
        for (int o = 0; o < 4800; o += 480) ch.process (b.l.data() + o, b.r.data() + o, 480, kRate);
        CHECK_NEAR (b.l[1000 + 72], 0.1, 1e-6, "mixed limiter: dry and wet aligned at +72 frames");
        ch.ins[0].bypass.store (true);
        Buf c; c.l.assign (9600, 0.0f); c.r.assign (9600, 0.0f); c.l[5000] = 0.1f;
        for (int o = 0; o < 9600; o += 480) ch.process (c.l.data() + o, c.r.data() + o, 480, kRate);
        CHECK_NEAR (c.l[5000 + 72], 0.1, 1e-6, "bypassed limiter keeps its latency");
    }
    // engine: every processor on a track and on the master, identical output for two runs and for 64 vs 4096 frame blocks
    auto build = [] (Engine& e, Controller& c) {
        GraphSpec g; g.master = 0.9f;
        TrackSpec t; t.id = "a"; t.gain = 0.8f; t.pan = -0.3f;
        Clip s; s.start = 0; s.length = 60000; s.source = Source::Sine; s.freq = 330.0f; s.amp = 0.8f; t.clips.push_back (s);
        Clip k; k.start = 5000; k.length = 1; k.source = Source::Click; k.amp = 0.9f; t.clips.push_back (k);
        g.tracks.push_back (t);
        CHECK (c.setGraph (g).empty(), "setGraph");
        const FxType order[] = { FxType::Eq, FxType::HighPass, FxType::Compressor, FxType::Gate, FxType::Delay, FxType::Reverb };
        for (int i = 0; i < 6; ++i)
        {
            InsertSpec sp; sp.type = (uint8_t) order[i]; sp.mix = (order[i] == FxType::Delay || order[i] == FxType::Reverb) ? 0.3f : 1.0f;
            defaultParams (order[i], sp.p.data());
            if (order[i] == FxType::Eq) { sp.p[4] = 4; sp.p[5] = 1; }
            CHECK (c.setInsert ("a", i, sp).empty(), "setInsert track");
        }
        InsertSpec lim; lim.type = (uint8_t) FxType::Limiter; defaultParams (FxType::Limiter, lim.p.data());
        CHECK (c.setInsert ("@master", 0, lim).empty(), "setInsert master");
        CHECK (c.chainLatency ("@master", 48000.0) == 72, "master limiter latency reported");
        CHECK (c.chainLatency ("a", 48000.0) == 0, "track chain latency reported");
        CHECK (c.play (0).empty(), "play");
        (void) e;
    };
    auto renderOnce = [&] (int block, bool guard) {
        Engine e; e.setSampleRate (kRate);
        Controller c (e);
        build (e, c);
        std::vector<float> l (96000), r (96000);
        for (int f = 0; f < 96000; f += block)
        {
            const int n = std::min (block, 96000 - f);
            if (guard) gRtGuard = true;
            e.render (l.data() + f, r.data() + f, n);
            gRtGuard = false;
        }
        uint64_t h = 1469598103934665603ull;
        for (size_t i = 0; i < l.size(); ++i)
        {
            uint32_t a, b; std::memcpy (&a, &l[i], 4); std::memcpy (&b, &r[i], 4);
            h = (h ^ a) * 1099511628211ull; h = (h ^ b) * 1099511628211ull;
        }
        float pk = 0; for (float v : l) pk = std::max (pk, std::fabs (v));
        return std::make_pair (h, pk);
    };
    gAllocs.store (0);
    const auto a = renderOnce (480, true);
    CHECK (gAllocs.load() == 0, "no allocation in render with all processors active");
    const auto b = renderOnce (480, false);
    const auto c64 = renderOnce (64, false);
    const auto c4096 = renderOnce (4096, false);
    CHECK (a.first == b.first, "two runs give the same output hash");
    CHECK (a.first == c64.first && a.first == c4096.first, "output identical for 64, 480 and 4096 frame blocks");
    CHECK (a.second > 0.05f && a.second <= 1.0f, "chain output is audible and within the master ceiling");
    // the chain above uses only the pre-parametricEq types: its output must not change when types/params are appended
    CHECK (a.first == 0xdaa8d99c964ce2c3ull, "pre-3589c chain output is bit-identical (hash recorded before kParams 16 -> 32)");
    std::printf ("  output hash %016llx, peak %.4f\n", (unsigned long long) a.first, a.second);
}

// ---- parametric EQ (3589c) -----------------------------------------------------------------------------------------------
// Magnitude in dB of an RBJ peaking biquad at f, computed here from the cookbook formulas (independent of Bq).
static double rbjPeakDb (double f0, double gDb, double q, double f, double rate)
{
    const double A = std::pow (10.0, gDb / 40.0), w0 = 6.283185307179586 * f0 / rate, al = std::sin (w0) / (2.0 * q), c = std::cos (w0);
    const double b0 = 1 + al * A, b1 = -2 * c, b2 = 1 - al * A, a0 = 1 + al / A, a1 = -2 * c, a2 = 1 - al / A;
    const double w = 6.283185307179586 * f / rate;
    auto mag2 = [w] (double x0, double x1, double x2) {
        const double re = x0 + x1 * std::cos (w) + x2 * std::cos (2 * w), im = -x1 * std::sin (w) - x2 * std::sin (2 * w);
        return re * re + im * im;
    };
    return 10.0 * std::log10 (mag2 (b0, b1, b2) / mag2 (a0, a1, a2));
}

// Parametric EQ with every band off and HP/LP off, then `set`.
static std::vector<std::pair<int, float>> peqOff (std::vector<std::pair<int, float>> set)
{
    std::vector<std::pair<int, float>> all;
    for (int b = 0; b < kPeqBands; ++b) all.push_back ({ 4 * b, 0.0f });
    for (auto& s : set) all.push_back (s);
    return all;
}

static uint64_t hashBuf (const Buf& b)
{
    uint64_t h = 1469598103934665603ull;
    for (size_t i = 0; i < b.l.size(); ++i)
    {
        uint32_t x, y; std::memcpy (&x, &b.l[i], 4); std::memcpy (&y, &b.r[i], 4);
        h = (h ^ x) * 1099511628211ull; h = (h ^ y) * 1099511628211ull;
    }
    return h;
}

static Buf noiseBuf (int n)
{
    Buf b; b.l.resize ((size_t) n); b.r.resize ((size_t) n);
    uint32_t s = 0x9e3779b9u;
    for (int i = 0; i < n; ++i)
    {
        s ^= s << 13; s ^= s >> 17; s ^= s << 5; b.l[(size_t) i] = ((float) (s & 0xffff) / 32768.0f - 1.0f) * 0.3f;
        s ^= s << 13; s ^= s >> 17; s ^= s << 5; b.r[(size_t) i] = ((float) (s & 0xffff) / 32768.0f - 1.0f) * 0.3f;
    }
    return b;
}

static double maxStep (const std::vector<float>& v, int from, int to)
{
    double m = 0;
    for (int i = from + 1; i < to; ++i) m = std::max (m, (double) std::fabs (v[(size_t) i] - v[(size_t) i - 1]));
    return m;
}

static void testParametricEq()
{
    std::printf ("parametric eq\n");
    const auto P = FxType::ParametricEq;
    // (a) bell +6 dB @ 1 kHz, Q 1 on band 3 (the others off) against the analytic RBJ response at 10 frequencies
    const auto bell = peqOff ({ { 8, 1 }, { 9, 1000 }, { 10, 6 }, { 11, 1 } });
    const double fs[] = { 50, 125, 250, 500, 707, 1000, 1414, 2000, 4000, 10000 };
    for (double f : fs)
    {
        char msg[96]; std::snprintf (msg, sizeof msg, "bell +6 dB @1 kHz Q1 at %.0f Hz matches the analytic response", f);
        CHECK_NEAR (gainDb (P, bell, f), rbjPeakDb (1000, 6, 1, f, kRate), 0.1, msg);
    }
    // (b) high-pass 24 dB/oct at 1 kHz: -24 dB one octave below, -3 dB at the cutoff, flat above
    const auto hp = peqOff ({ { 24, 24 }, { 25, 1000 } });
    CHECK_NEAR (gainDb (P, hp, 500), -24.0, 0.5, "HP 24 dB/oct one octave below");
    CHECK_NEAR (gainDb (P, hp, 1000), -3.0, 0.2, "HP 24 dB/oct cutoff");
    CHECK_NEAR (gainDb (P, hp, 10000), 0.0, 0.1, "HP passband");
    // every slope one octave past the cutoff (Butterworth: about slope dB; odd orders use a first-order stage)
    for (int slope : { 6, 12, 18, 24, 36, 48 })
    {
        char msg[64]; std::snprintf (msg, sizeof msg, "LP %d dB/oct one octave above", slope);
        const double expect = 10.0 * std::log10 (1.0 + std::pow (2.0, 2.0 * slope / 6.0));
        CHECK_NEAR (gainDb (P, peqOff ({ { 26, (float) slope }, { 27, 1000 } }), 2000), -expect, 0.6, msg);
        std::snprintf (msg, sizeof msg, "LP %d dB/oct passband", slope);
        CHECK_NEAR (gainDb (P, peqOff ({ { 26, (float) slope }, { 27, 1000 } }), 60), 0.0, 0.1, msg);
    }
    // shelves, notch and output gain
    CHECK_NEAR (gainDb (P, peqOff ({ { 0, 2 }, { 1, 200 }, { 2, 6 }, { 3, 0.7f } }), 30), 6.0, 0.3, "low shelf +6 dB below");
    CHECK_NEAR (gainDb (P, peqOff ({ { 20, 3 }, { 21, 6000 }, { 22, -6 }, { 23, 0.7f } }), 18000), -6.0, 0.5, "high shelf -6 dB above");
    CHECK (gainDb (P, peqOff ({ { 4, 4 }, { 5, 1000 }, { 7, 4 } }), 1000) < -30.0, "notch removes its centre frequency");
    CHECK_NEAR (gainDb (P, peqOff ({ { 4, 4 }, { 5, 1000 }, { 7, 4 } }), 4000), 0.0, 0.2, "notch leaves 2 octaves above alone");
    CHECK_NEAR (gainDb (P, peqOff ({ { 28, -6 } }), 1000), -6.0, 0.01, "output gain");
    // (c) all bands off and the defaults (flat bands) are bit-identical passthroughs
    {
        Buf ref = noiseBuf (48000), off = ref, def = ref;
        run (P, peqOff ({}), off);
        run (P, {}, def);
        CHECK (std::memcmp (off.l.data(), ref.l.data(), 48000 * 4) == 0 && std::memcmp (off.r.data(), ref.r.data(), 48000 * 4) == 0, "all bands off = bit-identical passthrough");
        CHECK (std::memcmp (def.l.data(), ref.l.data(), 48000 * 4) == 0 && std::memcmp (def.r.data(), ref.r.data(), 48000 * 4) == 0, "default (flat) EQ = bit-identical passthrough");
    }
    // constant parameters: identical output for 64, 128, 480, 512 and 4096 frame blocks (offline vs real-time cuts)
    {
        std::vector<std::pair<int, float>> busy;
        for (int b = 0; b < kPeqBands; ++b) busy.push_back ({ 4 * b + 2, (float) (b % 2 == 0 ? 4.5 : -3.5) });
        busy.push_back ({ 24, 18 }); busy.push_back ({ 25, 40 }); busy.push_back ({ 26, 36 }); busy.push_back ({ 27, 15000 }); busy.push_back ({ 28, -2 });
        Buf base = noiseBuf (48000);
        run (P, busy, base, 480);
        const uint64_t h = hashBuf (base);
        bool same = true;
        for (int blk : { 64, 128, 512, 4096 }) { Buf x = noiseBuf (48000); run (P, busy, x, blk); same = same && hashBuf (x) == h; }
        CHECK (same, "constant parameters: bit-identical output for 64/128/480/512/4096 frame blocks");
        std::printf ("  peq hash %016llx\n", (unsigned long long) h);
    }
    // a parameter jump glides (<= 20 ms) without a click: bell 2 kHz 0 -> +12 dB at sample 24000
    {
        Fx fx; Meter m; float p[kParams]; defaultParams (P, p);
        for (int b = 0; b < kPeqBands; ++b) p[4 * b] = 0;
        p[8] = 1; p[9] = 2000; p[10] = 0; p[11] = 1;
        Buf b = sineBuf (2000, 0.1, 48000);
        for (int o = 0; o < 48000; o += 480)
        {
            if (o == 24000) p[10] = 12;
            fx.process (P, p, b.l.data() + o, b.r.data() + o, 480, kRate, nullptr, m);
        }
        const double target = 0.1 * std::pow (10.0, 12.0 / 20.0);
        CHECK_NEAR (peakDb (b.l, 24000 + 1200, 24000 + 2400), 20.0 * std::log10 (target), 0.1, "gain jump reaches the target within 25 ms");
        CHECK (maxStep (b.l, 23000, 27000) <= 6.283185307179586 * 2000 / kRate * target * 1.05, "gain jump: no click (largest step <= the final sine's slope)");
        // a shape switch (bell -> notch -> off) fades through dry: no step larger than the louder sine's slope
        p[8] = 4;
        Buf c = sineBuf (2000, 0.1, 9600);
        for (int o = 0; o < 9600; o += 480) { if (o == 4800) p[8] = 0; fx.process (P, p, c.l.data() + o, c.r.data() + o, 480, kRate, nullptr, m); }
        CHECK (maxStep (c.l, 0, 9600) <= 6.283185307179586 * 2000 / kRate * target * 1.05, "shape switches are click-free");
        CHECK_NEAR (peakDb (c.l, 7200, 9600), 20.0 * std::log10 (0.1), 0.01, "band switched off -> dry level");
    }
    // a high-pass slope switch (24 -> 48 -> off) fades through dry: click-free on a 300 Hz sine just above the cutoff
    {
        Fx fx; Meter m; float p[kParams]; defaultParams (P, p);
        for (int b = 0; b < kPeqBands; ++b) p[4 * b] = 0;
        p[24] = 24; p[25] = 200;
        Buf b = sineBuf (300, 0.2, 14400);
        for (int o = 0; o < 14400; o += 480)
        {
            if (o == 4800) p[24] = 48;
            if (o == 9600) p[24] = 0;
            fx.process (P, p, b.l.data() + o, b.r.data() + o, 480, kRate, nullptr, m);
        }
        CHECK (maxStep (b.l, 2400, 14400) <= 6.283185307179586 * 300 / kRate * 0.2 * 1.1, "slope switches are click-free");
        CHECK_NEAR (peakDb (b.l, 12000, 14400), 20.0 * std::log10 (0.2), 0.01, "high-pass switched off -> dry level");
    }
    // in a chain: bypass and re-enable (the processor is reset while idle) gives the same output for any block size
    {
        auto chainRun = [] (int block) {
            Chain ch;
            ch.ins[0].type.store ((uint8_t) FxType::ParametricEq);
            float p[kParams]; defaultParams (FxType::ParametricEq, p);
            p[10] = 6; p[24] = 12; p[25] = 80;
            for (int i = 0; i < kParams; ++i) ch.ins[0].p[i].store (p[i]);
            Buf b = noiseBuf (38400);
            int o = 0;
            auto runTo = [&] (int end) { for (; o < end; o += std::min (block, end - o)) ch.process (b.l.data() + o, b.r.data() + o, std::min (block, end - o), kRate); };
            runTo (9600);
            ch.ins[0].bypass.store (true);
            runTo (19200);
            ch.ins[0].bypass.store (false);
            runTo (38400);
            return hashBuf (b);
        };
        const uint64_t h = chainRun (480);
        CHECK (h == chainRun (64) && h == chainRun (4096 / 8) && h == chainRun (1920), "bypass + re-enable: identical output for 64/480/512/1920 frame blocks");
    }
    // engine: parametric EQ on a track, no allocation in render, identical output for 64 / 480 / 4096 frame blocks
    {
        auto renderOnce = [] (int block, bool guard) {
            Engine e; e.setSampleRate (kRate);
            Controller c (e);
            GraphSpec g; g.master = 0.9f;
            TrackSpec t; t.id = "a"; t.gain = 0.8f;
            Clip s; s.start = 0; s.length = 60000; s.source = Source::Sine; s.freq = 220.0f; s.amp = 0.6f; t.clips.push_back (s);
            g.tracks.push_back (t);
            CHECK (c.setGraph (g).empty(), "setGraph");
            InsertSpec sp; sp.type = (uint8_t) FxType::ParametricEq; defaultParams (FxType::ParametricEq, sp.p.data());
            for (int b = 0; b < kPeqBands; ++b) sp.p[(size_t) (4 * b + 2)] = 3.0f;
            sp.p[24] = 48; sp.p[25] = 60; sp.p[26] = 48; sp.p[27] = 9000; sp.p[28] = -3;
            CHECK (c.setInsert ("a", 0, sp).empty(), "setInsert parametricEq (28 params)");
            CHECK (c.play (0).empty(), "play");
            std::vector<float> l (96000), r (96000);
            for (int f = 0; f < 96000; f += block)
            {
                const int n = std::min (block, 96000 - f);
                if (guard) gRtGuard = true;
                e.render (l.data() + f, r.data() + f, n);
                gRtGuard = false;
            }
            Buf b; b.l = l; b.r = r;
            return hashBuf (b);
        };
        gAllocs.store (0);
        const uint64_t a = renderOnce (480, true);
        CHECK (gAllocs.load() == 0, "no allocation in render with the parametric EQ active");
        CHECK (a == renderOnce (64, false) && a == renderOnce (4096, false), "engine: parametric EQ output identical for 64, 480 and 4096 frame blocks");
        std::printf ("  peq engine hash %016llx\n", (unsigned long long) a);
    }
}

// ---- dynamics: key input, gate look-ahead, true-peak limiter, gain reduction (3589d) -----------------------------------
// The 1.6.10 compressor, gate and limiter, copied verbatim from Dsp.h before 3589d: the golden reference that the new code
// with its appended parameters at their defaults must reproduce bit for bit.
struct Legacy
{
    double grState = 0, gateEnv = 0, gateGain = 1, relG = 1.0, sum = 0;
    int hold = 0, lw = 0, mw = 0, dqHead = 0, dqTail = 0, look = 72;
    bool gateOpen = false;
    float ring[2][kMaxLook + 1] = {}, mring[kMaxLook + 1] = {};
    int64_t dqIdx[kMaxLook + 2] = {}, sampleIdx = 0;
    float dqVal[kMaxLook + 2] = {};
    explicit Legacy (double rate) { look = limiterLook (rate); for (auto& v : mring) v = 1.0f; sum = (double) (look + 1); }
    static double coef (double ms, double rate) { return std::exp (-1.0 / (std::max (ms, 0.01) * 0.001 * rate)); }
    void comp (const float* p, float* L, float* R, int n, double rate)
    {
        const double thr = clampf (p[0], -60, 0), ratio = clampf (p[1], 1, 100), knee = clampf (p[4], 0, 24), mk = clampf (p[5], -24, 24);
        const double ca = coef (clampf (p[2], 0.05f, 500), rate), cr = coef (clampf (p[3], 1, 5000), rate);
        for (int i = 0; i < n; ++i)
        {
            const double lvl = linToDb (std::max (std::fabs (L[i]), std::fabs (R[i])));
            const double over = lvl - thr;
            double outDb;
            if (2 * over < -knee) outDb = lvl;
            else if (knee > 0 && 2 * std::fabs (over) <= knee) outDb = lvl + (1.0 / ratio - 1.0) * (over + knee / 2) * (over + knee / 2) / (2 * knee);
            else outDb = thr + over / ratio;
            const double target = outDb - lvl;
            const double c = target < grState ? ca : cr;
            grState = c * grState + (1 - c) * target;
            const float g = (float) dbToLin (grState + mk);
            L[i] *= g; R[i] *= g;
        }
    }
    void gate (const float* p, float* L, float* R, int n, double rate)
    {
        const double thr = clampf (p[0], -90, 0), ratio = clampf (p[1], 1, 100), range = clampf (p[5], -90, 0);
        const double ca = coef (clampf (p[2], 0.05f, 200), rate), cr = coef (clampf (p[3], 1, 5000), rate), cl = coef (5.0, rate);
        const int holdN = (int) (clampf (p[4], 0, 2000) * 0.001 * rate);
        for (int i = 0; i < n; ++i)
        {
            const double a = std::max (std::fabs (L[i]), std::fabs (R[i]));
            gateEnv = a > gateEnv ? a : cl * gateEnv + (1 - cl) * a;
            const double lvl = linToDb (gateEnv);
            if (lvl > thr) { gateOpen = true; hold = holdN; }
            else if (lvl < thr - 2.0) { if (hold > 0) --hold; else gateOpen = false; }
            double targetDb = 0;
            if (! gateOpen) targetDb = std::max (range, (lvl - thr) * (ratio - 1.0));
            const double targetLin = dbToLin (targetDb);
            const double c = targetLin > gateGain ? ca : cr;
            gateGain = c * gateGain + (1 - c) * targetLin;
            L[i] *= (float) gateGain; R[i] *= (float) gateGain;
        }
    }
    void limit (const float* p, float* L, float* R, int n, double rate)
    {
        const int D = look;
        const double ceil = dbToLin (clampf (p[0], -24, 0)), inG = dbToLin (clampf (p[2], -12, 24));
        const double rel = 1.0 - coef (clampf (p[1], 1, 2000), rate);
        const int cap = kMaxLook + 1, dqN = kMaxLook + 2;
        for (int i = 0; i < n; ++i)
        {
            const float xl = (float) (L[i] * inG), xr = (float) (R[i] * inG);
            const double pk = std::max (std::fabs ((double) xl), std::fabs ((double) xr));
            double raw = pk > ceil ? ceil / pk : 1.0;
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
            const int rp = (lw + cap - D) % cap;
            float ol = ring[0][rp] * avg, orr = ring[1][rp] * avg;
            const float c = (float) ceil;
            L[i] = ol > c ? c : (ol < -c ? -c : ol);
            R[i] = orr > c ? c : (orr < -c ? -c : orr);
            lw = (lw + 1) % cap;
            ++sampleIdx;
        }
    }
};

// Loud/quiet material with transients and a stereo difference (exercises attack, release, knee, hold and the limiter).
static Buf dynBuf (int n, double rate = kRate)
{
    Buf b = noiseBuf (n);
    for (int i = 0; i < n; ++i)
    {
        const double env = (i / 6000) % 3 == 0 ? 2.5 : ((i / 6000) % 3 == 1 ? 0.02 : 0.4);
        b.l[(size_t) i] = (float) (env * (b.l[(size_t) i] + 0.6 * std::sin (6.283185307179586 * 180.0 * i / rate)));
        b.r[(size_t) i] = (float) (env * 0.7 * b.r[(size_t) i]);
    }
    return b;
}

// Runs a processor at `rate` with explicit parameters (and an optional key) in blocks; returns the meter's per-block GR.
static std::vector<float> runP (FxType t, const float* p, Buf& b, int block, double rate = kRate, const Buf* key = nullptr)
{
    Fx fx; Meter m;
    std::vector<float> gr;
    const int n = (int) b.l.size();
    for (int o = 0; o < n; o += block)
    {
        const int k = std::min (block, n - o);
        fx.process (t, p, b.l.data() + o, b.r.data() + o, k, rate, nullptr, m,
                    key != nullptr ? key->l.data() + o : nullptr, key != nullptr ? key->r.data() + o : nullptr);
        gr.push_back (m.grDb.load());
    }
    return gr;
}

static void testDynamicsGolden()
{
    std::printf ("dynamics: appended params at their defaults = the 1.6.10 output, bit for bit\n");
    const int n = 48000;
    // compressor: several settings, self key, and "external" selected with no key connected (= self)
    const float comps[][6] = { { -18, 3, 10, 120, 6, 0 }, { -30, 8, 0.05f, 30, 0, 6 }, { -12, 1.5f, 200, 2000, 24, -3 }, { -40, 100, 1, 5, 12, 12 } };
    for (auto& c : comps)
        for (float keySrc : { 0.0f, 1.0f })
        {
            float p[kParams]; defaultParams (FxType::Compressor, p);
            for (int i = 0; i < 6; ++i) p[i] = c[i];
            p[6] = keySrc;
            Buf a = dynBuf (n), ref = dynBuf (n);
            runP (FxType::Compressor, p, a, 480);
            Legacy lg (kRate); lg.comp (p, ref.l.data(), ref.r.data(), n, kRate);
            CHECK (std::memcmp (a.l.data(), ref.l.data(), sizeof (float) * n) == 0 && std::memcmp (a.r.data(), ref.r.data(), sizeof (float) * n) == 0,
                   keySrc == 0 ? "compressor (self key) is bit-identical to 1.6.10" : "compressor, external key not connected = self, bit-identical");
        }
    const float gates[][6] = { { -50, 20, 1, 100, 50, -80 }, { -30, 2, 0.05f, 10, 0, -90 }, { -20, 100, 50, 1000, 500, -20 } };
    for (auto& g : gates)
        for (float keySrc : { 0.0f, 1.0f })
        {
            float p[kParams]; defaultParams (FxType::Gate, p);
            for (int i = 0; i < 6; ++i) p[i] = g[i];
            p[6] = keySrc;
            Buf a = dynBuf (n), ref = dynBuf (n);
            runP (FxType::Gate, p, a, 333);
            Legacy lg (kRate); lg.gate (p, ref.l.data(), ref.r.data(), n, kRate);
            CHECK (std::memcmp (a.l.data(), ref.l.data(), sizeof (float) * n) == 0 && std::memcmp (a.r.data(), ref.r.data(), sizeof (float) * n) == 0,
                   "gate (default look-ahead 0, hysteresis 2 dB) is bit-identical to 1.6.10");
        }
    const float lims[][3] = { { -1, 80, 0 }, { -6, 5, 12 }, { -0.1f, 1000, -6 } };
    for (double rate : { 44100.0, 48000.0, 96000.0 })
        for (auto& l : lims)
        {
            float p[kParams]; defaultParams (FxType::Limiter, p);
            for (int i = 0; i < 3; ++i) p[i] = l[i];
            Buf a = dynBuf (n, rate), ref = dynBuf (n, rate);
            runP (FxType::Limiter, p, a, 257, rate);
            Legacy lg (rate); lg.limit (p, ref.l.data(), ref.r.data(), n, rate);
            CHECK (std::memcmp (a.l.data(), ref.l.data(), sizeof (float) * n) == 0 && std::memcmp (a.r.data(), ref.r.data(), sizeof (float) * n) == 0,
                   "limiter (sample-peak mode) is bit-identical to 1.6.10");
        }
}

static void testKeyInput()
{
    std::printf ("dynamics: external key, key high-pass, RMS detector\n");
    // (b) compressor on a quiet constant signal, external key impulse at frame 2000: the gain drops on exactly that frame
    {
        float p[kParams]; defaultParams (FxType::Compressor, p);
        p[0] = -20; p[1] = 10; p[2] = 0.05f; p[3] = 50; p[4] = 0; p[6] = 1;
        Buf main; main.l.assign (4800, 0.03f); main.r.assign (4800, 0.03f);
        Buf key; key.l.assign (4800, 0.0f); key.r.assign (4800, 0.0f); key.l[2000] = 1.0f;
        Buf self = main;
        runP (FxType::Compressor, p, main, 480, kRate, &key);
        bool before = true;
        for (int i = 0; i < 2000; ++i) before = before && main.l[(size_t) i] == 0.03f && main.r[(size_t) i] == 0.03f;
        CHECK (before, "external key: untouched before the key impulse");
        CHECK (main.l[2000] < 0.03f * 0.9f && main.r[2000] < 0.03f * 0.9f, "external key: ducks on the exact frame of the key impulse (stereo linked)");
        runP (FxType::Compressor, p, self, 480); // external selected, no key connected
        CHECK (self.l[2000] == 0.03f && self.l[4799] == 0.03f, "external key not connected: keys from its own (quiet) input");
    }
    // gate opened by an external key: quiet main stays closed until the key burst
    {
        float p[kParams]; defaultParams (FxType::Gate, p);
        p[0] = -20; p[1] = 100; p[2] = 0.05f; p[3] = 5; p[4] = 0; p[5] = -60; p[6] = 1; // 5 ms release: closed well before frame 4700
        Buf main; main.l.assign (9600, 0.01f); main.r.assign (9600, 0.01f);
        Buf key; key.l.assign (9600, 0.0f); key.r.assign (9600, 0.0f);
        for (int i = 4800; i < 6000; ++i) key.l[(size_t) i] = 0.5f;
        runP (FxType::Gate, p, main, 480, kRate, &key);
        CHECK (main.l[4700] < 0.01f * 0.01f, "external key: the gate stays closed on the quiet main signal");
        CHECK (main.l[4799] < main.l[4800] && main.l[5900] > 0.0099f, "external key: the gate opens on the key burst's first frame");
    }
    // (c) key high-pass 100 Hz removes the ducking from a 40 Hz key tone
    {
        float p[kParams]; defaultParams (FxType::Compressor, p);
        p[0] = -24; p[1] = 4; p[2] = 1; p[3] = 50; p[4] = 0; p[6] = 1;
        auto worstGr = [&] (float hpHz) {
            p[7] = hpHz;
            Buf main = sineBuf (1000, 0.03, 48000);
            Buf key = sineBuf (40, 0.5, 48000);
            const auto gr = runP (FxType::Compressor, p, main, 480, kRate, &key);
            float w = 0; for (size_t i = gr.size() / 2; i < gr.size(); ++i) w = std::min (w, gr[i]);
            return (double) w;
        };
        const double off = worstGr (0), on = worstGr (100);
        CHECK (off < -10.0, "40 Hz key at -6 dBFS ducks hard without the key high-pass");
        CHECK (on > -0.01, "key high-pass 100 Hz (24 dB/oct): the 40 Hz key no longer ducks");
        std::printf ("  40 Hz key: GR %.2f dB without, %.4f dB with the 100 Hz key high-pass\n", off, on);
    }
    // block-size independence with a key, high-pass and RMS detector
    {
        float p[kParams]; defaultParams (FxType::Compressor, p);
        p[0] = -30; p[6] = 1; p[7] = 80; p[8] = 1;
        Buf key = dynBuf (48000);
        Buf a = noiseBuf (48000), b = a;
        runP (FxType::Compressor, p, a, 64, kRate, &key);
        runP (FxType::Compressor, p, b, 4096, kRate, &key);
        CHECK (hashBuf (a) == hashBuf (b), "compressor with key + high-pass + RMS: identical for 64 and 4096 frame blocks");
    }
}

static void testGateLookahead()
{
    std::printf ("gate look-ahead, hysteresis, latency\n");
    float p[kParams]; defaultParams (FxType::Gate, p);
    p[0] = -40; p[1] = 100; p[2] = 0.5f; p[3] = 5; p[4] = 20; p[5] = -80; // 5 ms release: fully closed by frame 4800
    // silence, then a transient that starts at its peak at frame 4800
    auto burst = [] { Buf b; b.l.assign (9600, 0.0f); b.r.assign (9600, 0.0f);
                      for (int i = 4800; i < 9600; ++i) b.l[(size_t) i] = b.r[(size_t) i] = (float) (0.5 * std::cos (6.283185307179586 * 1000.0 * (i - 4800) / kRate) * std::exp (-(i - 4800) / 2000.0));
                      return b; };
    Buf noLa = burst();
    runP (FxType::Gate, p, noLa, 480);
    CHECK (std::fabs (noLa.l[4800]) < 0.5f * 0.1f, "without look-ahead the transient's first frame is clipped by the closed gate");
    p[8] = 2;
    const int la = latencyFor (FxType::Gate, p, kRate);
    CHECK (la == 96, "2 ms look-ahead reports 96 frames of latency at 48 kHz");
    Buf withLa = burst();
    runP (FxType::Gate, p, withLa, 480);
    CHECK (std::fabs (withLa.l[(size_t) (4800 + la)]) > 0.5f * 0.95f, "2 ms look-ahead: the transient's first frame passes (gate already open)");
    double before = 0; for (int i = 0; i < 4800 + la; ++i) before = std::max (before, (double) std::fabs (withLa.l[(size_t) i]));
    CHECK (before == 0.0, "look-ahead: the output is the input delayed by the reported latency (nothing early)");
    // in a chain at 50 % dry/wet the dry path is delayed by the same latency (no comb)
    {
        Chain ch;
        ch.ins[0].type.store ((uint8_t) FxType::Gate);
        for (int i = 0; i < kParams; ++i) ch.ins[0].p[i].store (p[i]);
        ch.ins[0].mix.store (0.5f);
        Buf b = burst();
        for (int o = 0; o < 9600; o += 480) ch.process (b.l.data() + o, b.r.data() + o, 480, kRate);
        CHECK_NEAR (b.l[(size_t) (4800 + la)], 0.5, 0.5 * 0.03, "mixed gate: dry and wet aligned at +96 frames");
        CHECK (insertLatency (ch.ins[0], kRate) == 96, "insertLatency reads the live parameters");
    }
    // clamps: 10 ms at 44.1/48/96 kHz, clamped to kMaxLat at 192 kHz
    p[8] = 10;
    CHECK (latencyFor (FxType::Gate, p, 44100.0) == 441 && latencyFor (FxType::Gate, p, 48000.0) == 480 && latencyFor (FxType::Gate, p, 96000.0) == 960, "10 ms look-ahead at 44.1/48/96 kHz");
    CHECK (latencyFor (FxType::Gate, p, 192000.0) == kMaxLat, "look-ahead clamps to kMaxLat at 192 kHz");
    // hysteresis: a level hovering 1 dB under the threshold keeps the gate open with 2 dB hysteresis, closes it with 0 dB
    {
        float h[kParams]; defaultParams (FxType::Gate, h);
        h[0] = -20; h[1] = 100; h[2] = 0.05f; h[3] = 5; h[4] = 0; h[5] = -60;
        auto run1 = [&] (float hyst) {
            h[9] = hyst;
            Buf b; b.l.assign (19200, 0.0f); b.r.assign (19200, 0.0f);
            for (int i = 0; i < 19200; ++i) b.l[(size_t) i] = (float) ((i < 4800 ? 0.2 : std::pow (10.0, -21.0 / 20.0)) * (i % 2 ? 1 : -1));
            runP (FxType::Gate, h, b, 480);
            return std::fabs (b.l[19199]);
        };
        CHECK (run1 (2) > 0.08f, "hysteresis 2 dB: 1 dB under the threshold stays open");
        CHECK (run1 (0) < 0.001f, "hysteresis 0 dB: 1 dB under the threshold closes");
    }
    // engine: the reported latency follows the look-ahead parameter (setInsert re-plans PDC)
    {
        Engine e; e.setSampleRate (kRate);
        Controller c (e);
        GraphSpec g; g.master = 0.9f;
        TrackSpec t; t.id = "a";
        g.tracks.push_back (t);
        CHECK (c.setGraph (g).empty(), "setGraph");
        InsertSpec sp; sp.type = (uint8_t) FxType::Gate; defaultParams (FxType::Gate, sp.p.data());
        CHECK (c.setInsert ("a", 0, sp).empty() && c.chainLatency ("a", kRate) == 0, "gate without look-ahead: 0 frames");
        sp.p[8] = 2;
        CHECK (c.setInsert ("a", 0, sp).empty() && c.chainLatency ("a", kRate) == 96, "gate look-ahead 2 ms: 96 frames");
        CHECK (c.pdcReplanCount() >= 1, "changing only the look-ahead parameter re-planned PDC");
    }
}

// Largest true peak (BS.1770 meter, Loudness.h) of a stereo buffer from frame `from`.
static double truePeakDb (const Buf& b, int from, double rate)
{
    mmloud::TruePeak tl, tr; tl.prepare (rate); tr.prepare (rate);
    double pk = 0;
    for (size_t i = 0; i < b.l.size(); ++i)
    {
        const double a = tl.run (b.l[i]), c = tr.run (b.r[i]);
        if ((int) i >= from) pk = std::max ({ pk, a, c });
    }
    return 20.0 * std::log10 (pk + 1e-12);
}

static void testTruePeakLimiter()
{
    std::printf ("true-peak limiter\n");
    for (double rate : { 44100.0, 48000.0, 96000.0 })
    {
        float p[kParams]; defaultParams (FxType::Limiter, p);
        p[0] = -1; p[3] = 1;
        const int D = latencyFor (FxType::Limiter, p, rate);
        CHECK (D == limiterLook (rate) + truePeakDelay (rate) && truePeakDelay (rate) == 24, "true-peak latency = look-ahead + 24 frames");
        // fs/4 at 45 degrees: every sample at full scale (+-1.0), true peak +3 dBTP; on/off bursts with hard onsets; then loud noise
        const int n = (int) rate * 2;
        Buf b; b.l.assign ((size_t) n, 0.0f); b.r.assign ((size_t) n, 0.0f);
        for (int i = 0; i < n; ++i)
        {
            const double isp = std::sqrt (2.0) * std::sin (1.5707963267948966 * i + 0.7853981633974483);
            const bool on = (i / 4000) % 2 == 0 || i > n / 2;
            b.l[(size_t) i] = on ? (float) isp : 0.0f;
            b.r[(size_t) i] = on ? (float) (i > (3 * n) / 4 ? -isp : isp) : 0.0f;
        }
        Buf n2 = noiseBuf (n / 4);
        for (int i = 0; i < n / 4; ++i) { b.l[(size_t) (n / 4 + i)] += 3.0f * n2.l[(size_t) i]; b.r[(size_t) (n / 4 + i)] += 3.0f * n2.r[(size_t) i]; }
        Buf sp = b;
        CHECK (truePeakDb (b, 0, rate) > 2.9, "test signal has inter-sample peaks above full scale");
        runP (FxType::Limiter, p, b, 256, rate);
        const double tpOut = truePeakDb (b, 0, rate);
        std::printf ("  %.0f Hz: output true peak %.3f dBTP (ceiling -1 dBTP)\n", rate, tpOut);
        CHECK (tpOut <= -1.0, "true-peak mode: the output never exceeds -1 dBTP on the BS.1770 meter");
        CHECK (tpOut > -1.6, "true-peak mode: the output reaches the ceiling (not over-limited)");
        float sp3[kParams]; std::memcpy (sp3, p, sizeof (sp3)); sp3[3] = 0;
        runP (FxType::Limiter, sp3, sp, 256, rate);
        CHECK (truePeakDb (sp, 0, rate) > -0.5, "sample-peak mode lets the inter-sample peaks through (why true-peak mode exists)");
    }
    // quiet material passes untouched, delayed by the reported latency; block-size independent
    {
        float p[kParams]; defaultParams (FxType::Limiter, p);
        p[3] = 1;
        const int D = latencyFor (FxType::Limiter, p, kRate);
        Buf b = sineBuf (997, 0.1, 9600), ref = b;
        runP (FxType::Limiter, p, b, 480);
        double err = 0; for (int i = D; i < 9600; ++i) err = std::max (err, (double) std::fabs (b.l[(size_t) i] - ref.l[(size_t) (i - D)]));
        CHECK (err < 1e-7 && D == 96, "true-peak mode below the ceiling: untouched, delayed by 96 frames at 48 kHz");
        Buf x = dynBuf (48000), y = x;
        runP (FxType::Limiter, p, x, 64);
        runP (FxType::Limiter, p, y, 4096);
        CHECK (hashBuf (x) == hashBuf (y), "true-peak limiter: identical for 64 and 4096 frame blocks");
    }
}

// The song-journey stress case: four copies of a hot clip (220 Hz + 3.3 kHz, a 40-frame click every 0.5 s, about -0.4 dBFS)
// summed from frame 0, so about +11 dB over a -1 dBTP ceiling, into the "Master limiter -1 dBTP" factory preset (ceiling -1,
// release 80 ms, input +2 dB, true peak). Run through a Chain the way the engine and the offline render run it: a chain whose
// limiter was just set up (fresh render, flush, or added while playing) must hold the ceiling from its first output frame.
static void testLimiterOverload()
{
    std::printf ("limiter: +11 dB overload from frame 0 holds the ceiling\n");
    const float preset[] = { -1, 80, 2, 1 };
    const int n = 48000 * 3;
    Buf hot; hot.l.resize ((size_t) n); hot.r.resize ((size_t) n);
    for (int i = 0; i < n; ++i)
    {
        const double click = i % 24000 < 40 ? 0.5 : 0.0;
        const double v = std::clamp (std::sin (6.283185307179586 * 220.0 * i / kRate) * 0.45 + std::sin (6.283185307179586 * 3300.0 * i / kRate) * 0.3 + click, -1.0, 1.0);
        const float s = (float) (4.0 * std::round (v * 0.95 * 32767.0) / 32768.0);
        hot.l[(size_t) i] = s; hot.r[(size_t) i] = s;
    }
    double inPk = 0; for (float x : hot.l) inPk = std::max (inPk, (double) std::fabs (x));
    CHECK (20.0 * std::log10 (inPk) > 10.0, "stress input is more than +10 dB over a -1 dB ceiling");
    for (int block : { 128, 480 })
    {
        Chain ch;
        float p[kParams]; defaultParams (FxType::Limiter, p);
        for (int j = 0; j < 4; ++j) p[j] = preset[j];
        for (int i = 0; i < kParams; ++i) ch.ins[0].p[i].store (p[i]);
        ch.ins[0].type.store ((uint8_t) FxType::Limiter);
        Buf b = hot;
        for (int o = 0; o < n; o += block) ch.process (b.l.data() + o, b.r.data() + o, std::min (block, n - o), kRate);
        double sp = 0; for (int i = 0; i < n; ++i) sp = std::max ({ sp, (double) std::fabs (b.l[(size_t) i]), (double) std::fabs (b.r[(size_t) i]) });
        const double spDb = 20.0 * std::log10 (sp), tpDb = truePeakDb (b, 0, kRate);
        std::printf ("  chain, %d-frame blocks: sample peak %.3f dBFS, true peak %.3f dBTP (ceiling -1)\n", block, spDb, tpDb);
        CHECK (spDb <= -1.0 + 1e-4, "overload: output sample peak <= the ceiling");
        CHECK (tpDb <= -1.0 + 0.01, "overload: output true peak <= ceiling + 0.01 dB");
        CHECK (tpDb > -1.6, "overload: the output still reaches the ceiling (not over-limited)");
        // the processor alone (no chain around it)
        float q[kParams]; defaultParams (FxType::Limiter, q);
        for (int j = 0; j < 4; ++j) q[j] = preset[j];
        Buf f = hot;
        runP (FxType::Limiter, q, f, block);
        double fsp = 0; for (int i = 0; i < n; ++i) fsp = std::max ({ fsp, (double) std::fabs (f.l[(size_t) i]), (double) std::fabs (f.r[(size_t) i]) });
        const double fTp = truePeakDb (f, 0, kRate);
        std::printf ("  processor, %d-frame blocks: sample peak %.3f dBFS, true peak %.3f dBTP (ceiling -1)\n", block, 20.0 * std::log10 (fsp), fTp);
        CHECK (20.0 * std::log10 (fsp) <= -1.0 + 1e-4 && fTp <= -1.0 + 0.01, "overload, processor alone: sample and true peak <= the ceiling");
    }
}

static void testGainReduction()
{
    std::printf ("gain reduction meters\n");
    // compressor 4:1, hard knee, steady tone 6 dB over the threshold -> 6 - 6/4 = 4.5 dB
    {
        float p[kParams]; defaultParams (FxType::Compressor, p);
        p[0] = -20; p[1] = 4; p[4] = 0;
        Buf sq; sq.l.resize (48000); sq.r.resize (48000);
        for (int i = 0; i < 48000; ++i) sq.l[(size_t) i] = sq.r[(size_t) i] = (float) (std::pow (10.0, -14.0 / 20.0) * ((i / 24) % 2 ? 1 : -1));
        const auto gr = runP (FxType::Compressor, p, sq, 480);
        CHECK_NEAR (gr.back(), -4.5, 0.2, "compressor peak detector: GR 4.5 dB for a tone 6 dB over at 4:1");
        p[8] = 1;
        Buf s = sineBuf (1000, std::pow (10.0, -14.0 / 20.0) * std::sqrt (2.0), 48000);
        const auto gr2 = runP (FxType::Compressor, p, s, 480);
        CHECK_NEAR (gr2.back(), -4.5, 0.2, "compressor RMS detector: GR 4.5 dB for a sine whose RMS is 6 dB over at 4:1");
    }
    {
        float p[kParams]; defaultParams (FxType::Gate, p);
        p[0] = -40; p[1] = 100; p[5] = -30;
        Buf q = sineBuf (500, std::pow (10.0, -60.0 / 20), 48000);
        const auto gr = runP (FxType::Gate, p, q, 480);
        CHECK_NEAR (gr.back(), -30.0, 0.2, "gate: GR equals the range while closed");
    }
    {
        float p[kParams]; defaultParams (FxType::Limiter, p);
        p[0] = -6;
        Buf d; d.l.assign (48000, 1.0f); d.r.assign (48000, -1.0f);
        const auto gr = runP (FxType::Limiter, p, d, 480);
        CHECK_NEAR (gr.back(), -6.0, 0.2, "limiter: GR 6 dB for a 0 dBFS signal at a -6 dB ceiling");
        p[3] = 1;
        Buf d2; d2.l.assign (48000, 1.0f); d2.r.assign (48000, -1.0f);
        const auto gr2 = runP (FxType::Limiter, p, d2, 480);
        CHECK_NEAR (gr2.back(), -6.05, 0.2, "true-peak limiter: GR about 6 dB (ceiling minus its 0.05 dB margin)");
    }
    // MX5a: what the strip reads (insertGrDb): the compressor's value, 0 when bypassed or empty, never positive or NaN
    {
        InsertParams ip;
        CHECK (insertGrDb (ip) == 0.0f, "MX5a: empty position reports 0");
        ip.type.store ((uint8_t) FxType::Compressor);
        ip.meter.grDb.store (-4.5f);
        CHECK (insertGrDb (ip) == -4.5f, "MX5a: active compressor reports its gain reduction");
        ip.bypass.store (true);
        CHECK (insertGrDb (ip) == 0.0f, "MX5a: bypassed insert reports 0 (its last value is stale)");
        ip.bypass.store (false);
        ip.meter.grDb.store (3.0f);
        CHECK (insertGrDb (ip) == 0.0f, "MX5a: a positive value is refused as 0");
        ip.meter.grDb.store (std::nanf (""));
        CHECK (insertGrDb (ip) == 0.0f, "MX5a: NaN reports 0");
    }
}

// Engine render with the new dynamics settings allocates nothing (true-peak filter set up on the audio thread included).
static void testDynamicsNoAlloc()
{
    std::printf ("dynamics: no allocation in render\n");
    Engine e; e.setSampleRate (kRate);
    Controller c (e);
    GraphSpec g; g.master = 0.9f;
    TrackSpec t; t.id = "a"; t.gain = 0.8f;
    Clip s; s.start = 0; s.length = 60000; s.source = Source::Sine; s.freq = 330.0f; s.amp = 0.9f; t.clips.push_back (s);
    g.tracks.push_back (t);
    CHECK (c.setGraph (g).empty(), "setGraph");
    InsertSpec gt; gt.type = (uint8_t) FxType::Gate; defaultParams (FxType::Gate, gt.p.data()); gt.p[7] = 120; gt.p[8] = 5;
    InsertSpec cp; cp.type = (uint8_t) FxType::Compressor; defaultParams (FxType::Compressor, cp.p.data()); cp.p[7] = 80; cp.p[8] = 1;
    InsertSpec lm; lm.type = (uint8_t) FxType::Limiter; defaultParams (FxType::Limiter, lm.p.data()); lm.p[3] = 1;
    CHECK (c.setInsert ("a", 0, gt).empty() && c.setInsert ("a", 1, cp).empty() && c.setInsert ("@master", 0, lm).empty(), "setInsert");
    CHECK (c.chainLatency ("@master", kRate) == 96, "master true-peak limiter latency reported");
    CHECK (c.play (0).empty(), "play");
    std::vector<float> l (48000), r (48000);
    gAllocs.store (0);
    for (int f = 0; f < 48000; f += 480)
    {
        gRtGuard = true;
        e.render (l.data() + f, r.data() + f, 480);
        gRtGuard = false;
    }
    CHECK (gAllocs.load() == 0, "no allocation in render with key high-pass, RMS, gate look-ahead and a true-peak limiter");
    float pk = 0; for (float v : l) pk = std::max (pk, std::fabs (v));
    CHECK (pk > 0.05f, "output is audible");
}

// CPU per stereo instance (printed for the report; not a pass/fail figure, timing on a shared PC is noisy).
static void benchDynamics()
{
    std::printf ("dynamics cpu\n");
    struct Case { const char* name; FxType t; int idx[3]; float val[3]; };
    const Case cases[] = {
        { "compressor (RMS, key high-pass)", FxType::Compressor, { 7, 8, 0 }, { 80, 1, -30 } },
        { "gate (look-ahead 5 ms, key high-pass)", FxType::Gate, { 7, 8, 0 }, { 120, 5, -30 } },
        { "limiter (sample peak)", FxType::Limiter, { 3, 2, 0 }, { 0, 12, -1 } },
        { "limiter (true peak)", FxType::Limiter, { 3, 2, 0 }, { 1, 12, -1 } },
    };
    for (auto& cs : cases)
        for (double rate : { 44100.0, 48000.0 })
            for (int block : { 64, 128, 512 })
            {
                Fx fx; Meter m; float p[kParams]; defaultParams (cs.t, p);
                for (int k = 0; k < 3; ++k) p[cs.idx[k]] = cs.val[k];
                const int seconds = 5, total = (int) rate * seconds;
                Buf x = dynBuf (block, rate);
                const Buf src = x;
                const auto t0 = std::chrono::steady_clock::now();
                for (int o = 0; o < total; o += block)
                {
                    std::memcpy (x.l.data(), src.l.data(), sizeof (float) * (size_t) block);
                    std::memcpy (x.r.data(), src.r.data(), sizeof (float) * (size_t) block);
                    fx.process (cs.t, p, x.l.data(), x.r.data(), block, rate, nullptr, m);
                }
                const double sec = std::chrono::duration<double> (std::chrono::steady_clock::now() - t0).count();
                std::printf ("  cpu %s %.0f Hz %d frames: %.3f %% of one core\n", cs.name, rate, block, 100.0 * sec / seconds);
            }
}

// CPU per stereo instance, all 6 bands boosted + HP and LP at 48 dB/oct (printed for the report; not a pass/fail figure,
// timing on a shared PC is noisy).
static void benchParametricEq()
{
    std::printf ("parametric eq cpu\n");
    for (double rate : { 44100.0, 48000.0 })
        for (int block : { 64, 128, 512 })
        {
            Fx fx; Meter m; float p[kParams]; defaultParams (FxType::ParametricEq, p);
            for (int b = 0; b < kPeqBands; ++b) p[4 * b + 2] = 3.0f;
            p[24] = 48; p[25] = 40; p[26] = 48; p[27] = 15000;
            const int seconds = 10, total = (int) rate * seconds;
            Buf x = noiseBuf (block);
            const Buf src = x;
            const auto t0 = std::chrono::steady_clock::now();
            for (int o = 0; o < total; o += block)
            {
                std::memcpy (x.l.data(), src.l.data(), sizeof (float) * (size_t) block);
                std::memcpy (x.r.data(), src.r.data(), sizeof (float) * (size_t) block);
                fx.process (FxType::ParametricEq, p, x.l.data(), x.r.data(), block, rate, nullptr, m);
            }
            const double sec = std::chrono::duration<double> (std::chrono::steady_clock::now() - t0).count();
            std::printf ("  cpu parametricEq %.0f Hz %d frames: %.3f %% of one core\n", rate, block, 100.0 * sec / seconds);
        }
}

// ---- delay / reverb / chorus / flanger (NATIVE-builtin-fx-delay-reverb-chorus) ------------------------------------------

// The 1.6.10 delay and reverb, copied verbatim from Dsp.h before this task: the golden reference for the appended defaults.
struct LegacyDR
{
    int dw = 0; double dsm = -1.0; float dampL = 0, dampR = 0;
    static constexpr int kComb = 8, kAp = 4;
    int combLen[2][kComb] = {}, apLen[2][kAp] = {};
    float* comb[2][kComb] = {}; float* ap[2][kAp] = {};
    int combPos[2][kComb] = {}, apPos[2][kAp] = {};
    float store[2][kComb] = {};
    std::vector<float> heavyStore = std::vector<float> ((size_t) kHeavyFrames * 2, 0.0f);
    float* heavy() { return heavyStore.data(); }
    void setupReverb (double rate)
    {
        static const int ct[kComb] = { 1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617 };
        static const int at[kAp] = { 556, 441, 341, 225 };
        const double sc = rate / 44100.0;
        for (int ch = 0; ch < 2; ++ch)
        {
            float* base = heavy() + (size_t) ch * kHeavyFrames;
            size_t o = 0;
            for (int i = 0; i < kComb; ++i) { combLen[ch][i] = std::max (8, (int) std::lround ((ct[i] + 23 * ch) * sc)); comb[ch][i] = base + o; o += (size_t) combLen[ch][i]; }
            for (int i = 0; i < kAp; ++i) { apLen[ch][i] = std::max (8, (int) std::lround ((at[i] + 23 * ch) * sc)); ap[ch][i] = base + o; o += (size_t) apLen[ch][i]; }
        }
    }
    void delay (const float* p, float* L, float* R, int n, double rate)
    {
        const int len = std::min (kHeavyFrames, (int) (1.2 * rate) + 8);
        float* bl = heavy(); float* br = heavy() + kHeavyFrames;
        const double tgt = clampf (p[0], 1, 1000) * 0.001 * rate;
        const float fb = clampf (p[1], 0, 0.95f);
        const float damp = (float) (1.0 - std::exp (-6.283185307179586 * clampf (p[2], 200, 20000) / rate));
        const bool pp = p[3] >= 0.5f;
        if (dsm < 0) dsm = tgt;
        for (int i = 0; i < n; ++i)
        {
            dsm += (tgt - dsm) * 0.0005;
            double rpos = (double) dw - dsm;
            while (rpos < 0) rpos += len;
            const int i0 = (int) rpos;
            const float fr = (float) (rpos - i0);
            const int i1 = (i0 + 1) % len;
            const float dl = bl[i0] + (bl[i1] - bl[i0]) * fr, dr = br[i0] + (br[i1] - br[i0]) * fr;
            dampL += (dl - dampL) * damp; dampR += (dr - dampR) * damp;
            dampL = flush (dampL); dampR = flush (dampR);
            if (pp) { bl[dw] = flush (0.5f * (L[i] + R[i]) + fb * dampR); br[dw] = flush (fb * dampL); }
            else { bl[dw] = flush (L[i] + fb * dampL); br[dw] = flush (R[i] + fb * dampR); }
            L[i] = dl; R[i] = dr;
            dw = (dw + 1) % len;
        }
    }
    void reverb (const float* p, float* L, float* R, int n)
    {
        const float size = clampf (p[0], 0, 1), width = clampf (p[2], 0, 1);
        const float feedback = 0.7f + 0.28f * size, d1 = 0.4f * clampf (p[1], 0, 1), d2 = 1.0f - d1;
        const float w1 = 0.5f * (1.0f + width), w2 = 0.5f * (1.0f - width);
        for (int i = 0; i < n; ++i)
        {
            const float in = (L[i] + R[i]) * 0.015f;
            float o[2] = { 0, 0 };
            for (int ch = 0; ch < 2; ++ch)
            {
                for (int k = 0; k < kComb; ++k)
                {
                    float* b = comb[ch][k]; int& pos = combPos[ch][k];
                    const float y = b[pos]; float& st = store[ch][k];
                    st = flush (y * d2 + st * d1);
                    b[pos] = flush (in + st * feedback);
                    if (++pos >= combLen[ch][k]) pos = 0;
                    o[ch] += y;
                }
                for (int k = 0; k < kAp; ++k)
                {
                    float* b = ap[ch][k]; int& pos = apPos[ch][k];
                    const float bo = b[pos]; const float x = o[ch];
                    o[ch] = -x + bo;
                    b[pos] = flush (x + bo * 0.5f);
                    if (++pos >= apLen[ch][k]) pos = 0;
                }
            }
            L[i] = 3.0f * (o[0] * w1 + o[1] * w2);
            R[i] = 3.0f * (o[1] * w1 + o[0] * w2);
        }
    }
};

// Runs a processor with explicit parameters in blocks; `segs` = a tempo map (timeline sample of frame 0 = 0) or empty.
static void runT (FxType t, const float* p, Buf& b, int block, const std::vector<TempoSeg>& segs = {}, double rate = kRate)
{
    static std::vector<float> heavyStore;
    heavyStore.assign ((size_t) kHeavyFrames * 2, 0.0f);
    Fx fx; Meter m;
    const int n = (int) b.l.size();
    for (int o = 0; o < n; o += block)
    {
        const TempoView tv { segs.data(), (int) segs.size(), (int64_t) o };
        fx.process (t, p, b.l.data() + o, b.r.data() + o, std::min (block, n - o), rate, heavyStore.data(), m, nullptr, nullptr, segs.empty() ? nullptr : &tv);
    }
}

static Buf impulseBuf (int n, int at = 0) { Buf b; b.l.assign ((size_t) n, 0.0f); b.r.assign ((size_t) n, 0.0f); b.l[(size_t) at] = 1.0f; return b; }
static int firstAbove (const std::vector<float>& v, int from, float thr)
{
    for (int i = from; i < (int) v.size(); ++i) if (std::fabs (v[(size_t) i]) > thr) return i;
    return -1;
}
static int peakIndex (const std::vector<float>& v, int from, int to)
{
    int k = from;
    for (int i = from; i < to; ++i) if (std::fabs (v[(size_t) i]) > std::fabs (v[(size_t) k])) k = i;
    return k;
}

static void testDelayReverbGolden()
{
    std::printf ("delay/reverb: appended params at their defaults = the 1.6.10 output, bit for bit\n");
    struct Case { FxType t; std::vector<std::pair<int, float>> set; };
    const Case cases[] = {
        { FxType::Delay, {} }, { FxType::Delay, { { 0, 123 }, { 1, 0.8f }, { 2, 3000 }, { 3, 1 } } },
        { FxType::Reverb, {} }, { FxType::Reverb, { { 0, 0.9f }, { 1, 0.1f }, { 2, 0.4f } } },
    };
    for (auto& cs : cases)
        for (int block : { 64, 512 })
        {
            float p[kParams]; defaultParams (cs.t, p);
            for (auto& [i, v] : cs.set) p[i] = v;
            Buf a = noiseBuf (60000); a.l[100] = 1.0f;
            Buf g = a;
            runT (cs.t, p, a, block);
            LegacyDR lg;
            if (cs.t == FxType::Reverb) lg.setupReverb (kRate);
            for (int o = 0; o < (int) g.l.size(); o += block)
            {
                const int k = std::min (block, (int) g.l.size() - o);
                if (cs.t == FxType::Delay) lg.delay (p, g.l.data() + o, g.r.data() + o, k, kRate);
                else lg.reverb (p, g.l.data() + o, g.r.data() + o, k);
            }
            CHECK (hashBuf (a) == hashBuf (g), cs.t == FxType::Delay ? "delay = 1.6.10 golden" : "reverb = 1.6.10 golden");
        }
}

static void testDelaySync()
{
    std::printf ("delay tempo sync\n");
    float p[kParams]; defaultParams (FxType::Delay, p);
    p[1] = 0; p[2] = 20000; p[4] = 1; p[5] = 9; // 1/8, no feedback
    {
        Buf b = impulseBuf (24000);
        runT (FxType::Delay, p, b, 512, { { 0, 120.0 } });
        const int k = peakIndex (b.l, 1, 24000);
        CHECK (std::abs (k - 12000) <= 1, "1/8 at 120 BPM = 250.0 ms (12000 frames at 48 kHz)");
        std::printf ("  1/8 @ 120 BPM: echo at %d frames = %.3f ms\n", k, 1000.0 * k / kRate);
    }
    // tempo change 120 -> 90 at 1 s; impulse 1 s later (the 45 ms glide has settled)
    const std::vector<TempoSeg> map { { 0, 120.0 }, { 48000, 90.0 } };
    {
        Buf b = impulseBuf (120000, 96000);
        runT (FxType::Delay, p, b, 512, map);
        const int k = peakIndex (b.l, 96001, 120000) - 96000;
        CHECK (std::abs (k - 16000) <= 1, "1/8 at 90 BPM after a tempo change = 333.33 ms (16000 frames)");
        std::printf ("  1/8 @ 90 BPM after the change: echo at %d frames = %.3f ms\n", k, 1000.0 * k / kRate);
    }
    // block-size independence across the change, and no step bigger than the material's at the change (no click)
    {
        Buf ref = sineBuf (220, 0.5, 120000);
        runT (FxType::Delay, p, ref, 480, map);
        for (int block : { 64, 128, 1000 })
        {
            Buf b = sineBuf (220, 0.5, 120000);
            runT (FxType::Delay, p, b, block, map);
            CHECK (hashBuf (b) == hashBuf (ref), "synced delay is block-size independent across a tempo change");
        }
        CHECK (maxStep (ref.l, 47000, 60000) < 0.06, "tempo change glides (no click)");
    }
    // no map: the manual time p0
    {
        Buf b = impulseBuf (24000);
        p[0] = 100;
        runT (FxType::Delay, p, b, 512);
        CHECK (peakIndex (b.l, 1, 24000) == 4800, "sync without a tempo map uses the manual time");
    }
    // right-channel offset +50 %: left at 250 ms, right at 375 ms
    {
        Buf b = impulseBuf (30000); b.r[0] = 1.0f;
        p[6] = 50;
        runT (FxType::Delay, p, b, 512, { { 0, 120.0 } });
        CHECK (std::abs (peakIndex (b.l, 1, 30000) - 12000) <= 1 && std::abs (peakIndex (b.r, 1, 30000) - 18000) <= 1, "right offset +50 %");
    }
}

// T60 from the Schroeder backward-integrated energy decay (T30 fit: -5 .. -35 dB, x 2).
static double rt60 (const std::vector<float>& v, double rate)
{
    std::vector<double> e (v.size() + 1, 0.0);
    for (size_t i = v.size(); i-- > 0;) e[i] = e[i + 1] + (double) v[i] * v[i];
    const double tot = e[0];
    int a = -1, b = -1;
    for (size_t i = 0; i < v.size(); ++i)
    {
        const double db = 10.0 * std::log10 (e[i] / tot + 1e-300);
        if (a < 0 && db <= -5.0) a = (int) i;
        if (b < 0 && db <= -35.0) { b = (int) i; break; }
    }
    return a < 0 || b < 0 ? -1.0 : 2.0 * (b - a) / rate;
}

static void testReverbExtras()
{
    std::printf ("reverb: decay time, pre-delay, early reflections, cuts, silent tail\n");
    for (float t60 : { 1.0f, 4.0f })
    {
        float p[kParams]; defaultParams (FxType::Reverb, p);
        p[1] = 0; p[4] = t60; // undamped, so the broadband decay is the combs' decay
        Buf b = impulseBuf ((int) (kRate * (t60 * 2.0 + 1.0)));
        runT (FxType::Reverb, p, b, 512);
        const double m = rt60 (b.l, kRate);
        std::printf ("  decay %.1f s: measured RT60 %.3f s\n", t60, m);
        CHECK (m > 0.85 * t60 && m < 1.15 * t60, "RT60 within 15 % of the decay setting");
    }
    {
        float p[kParams]; defaultParams (FxType::Reverb, p);
        Buf a = impulseBuf (24000); runT (FxType::Reverb, p, a, 512);
        p[3] = 100;
        Buf b = impulseBuf (24000); runT (FxType::Reverb, p, b, 512);
        const int fa = firstAbove (a.l, 0, 1e-6f), fb = firstAbove (b.l, 0, 1e-6f);
        CHECK (fa > 0 && fb - fa == 4800, "pre-delay 100 ms moves the tail by 4800 frames");
        p[3] = 0; p[7] = 1;
        Buf c = impulseBuf (24000); runT (FxType::Reverb, p, c, 512);
        CHECK (firstAbove (c.l, 0, 1e-6f) == (int) std::lround (7.1 * 0.001 * kRate), "first early reflection at 7.1 ms");
    }
    {
        float p[kParams]; defaultParams (FxType::Reverb, p);
        Buf a = sineBuf (8000, 0.3, 48000); runT (FxType::Reverb, p, a, 512);
        p[6] = 1000;
        Buf b = sineBuf (8000, 0.3, 48000); runT (FxType::Reverb, p, b, 512);
        CHECK (rmsDb (b.l, 24000, 48000) < rmsDb (a.l, 24000, 48000) - 20.0, "high cut 1 kHz removes an 8 kHz tail");
        p[6] = 0; p[5] = 1000;
        Buf c = sineBuf (60, 0.3, 48000); Buf d = c;
        runT (FxType::Reverb, p, c, 512);
        p[5] = 0; runT (FxType::Reverb, p, d, 512);
        CHECK (rmsDb (c.l, 24000, 48000) < rmsDb (d.l, 24000, 48000) - 20.0, "low cut 1 kHz removes a 60 Hz tail");
    }
    // 30 s of silence after an impulse, without FTZ/DAZ: time per second stays flat (flush() zeroes the tail)
    {
        float p[kParams]; defaultParams (FxType::Reverb, p); p[0] = 0.9f; p[4] = 3;
        std::vector<float> heavyStore ((size_t) kHeavyFrames * 2, 0.0f);
        Fx fx; Meter m;
        std::vector<float> l (128), r (128);
        std::vector<double> sec;
        for (int s = 0; s < 30; ++s)
        {
            const auto t0 = std::chrono::steady_clock::now();
            for (int o = 0; o < 48000; o += 128)
            {
                std::fill (l.begin(), l.end(), 0.0f); std::fill (r.begin(), r.end(), 0.0f);
                if (s == 0 && o == 0) l[0] = 1.0f;
                fx.process (FxType::Reverb, p, l.data(), r.data(), 128, kRate, heavyStore.data(), m);
            }
            sec.push_back (std::chrono::duration<double> (std::chrono::steady_clock::now() - t0).count());
        }
        auto med = [] (std::vector<double> v) { std::sort (v.begin(), v.end()); return v[v.size() / 2]; };
        const double first = med ({ sec.begin(), sec.begin() + 5 }), last = med ({ sec.end() - 5, sec.end() });
        std::printf ("  silent tail: first 5 s median %.3f ms/s, last 5 s median %.3f ms/s\n", first * 1000, last * 1000);
        CHECK (last < first * 2.5 + 0.0005, "no denormal slowdown on a 30 s silent tail");
    }
}

static void testModulation()
{
    std::printf ("chorus / flanger\n");
    const std::vector<TempoSeg> map { { 0, 120.0 }, { 30000, 97.0 } };
    for (FxType t : { FxType::Chorus, FxType::Flanger })
        for (int sync : { 0, 1 })
        {
            float p[kParams]; defaultParams (t, p);
            if (t == FxType::Chorus) p[3] = 4; else p[3] = 0.7f;
            p[5] = (float) sync; p[6] = 6;
            Buf ref = noiseBuf (60000);
            runT (t, p, ref, 480, map);
            for (int block : { 64, 128, 333 })
            {
                Buf b = noiseBuf (60000);
                runT (t, p, b, block, map);
                CHECK (hashBuf (b) == hashBuf (ref), "modulation: offline == RT for any block size (bit-identical)");
            }
            bool fin = true; for (float v : ref.l) fin = fin && std::isfinite (v);
            CHECK (fin && rmsDb (ref.l, 10000, 60000) > rmsDb (noiseBuf (60000).l, 10000, 60000) - 10.0, "modulation output finite and audible");
        }
    // flanger notches: delay D, no sweep, no feedback, 50/50 with the dry signal -> nulls at (2k+1) / (2D), spacing 1 / D
    for (float dms : { 1.0f, 2.0f })
    {
        float p[kParams]; defaultParams (FxType::Flanger, p);
        p[1] = 0; p[2] = dms; p[3] = 0;
        auto gain = [&] (double f) {
            Buf b = sineBuf (f, 0.5, 24000); const Buf dry = b;
            runT (FxType::Flanger, p, b, 512);
            for (size_t i = 0; i < b.l.size(); ++i) b.l[i] = 0.5f * (b.l[i] + dry.l[i]);
            return rmsDb (b.l, 12000, 24000) - rmsDb (dry.l, 12000, 24000);
        };
        const double sp = 1000.0 / dms;
        const double n1 = gain (0.5 * sp), n2 = gain (1.5 * sp), pk = gain (sp);
        std::printf ("  flanger %.0f ms: %.0f Hz %.1f dB, %.0f Hz %.1f dB, peak %.0f Hz %.2f dB\n", dms, 0.5 * sp, n1, 1.5 * sp, n2, sp, pk);
        CHECK (n1 < -30.0 && n2 < -30.0 && std::fabs (pk) < 0.5, "flanger notch spacing = 1 / delay");
    }
}

// Engine: a synced delay inside a rendered graph with a tempo map; renders with different block sizes are identical, the
// echo follows the map, and render allocates nothing.
static void testTempoEngine()
{
    std::printf ("engine: tempo map -> synced delay, block-size independent, no allocation\n");
    auto render = [] (int block, bool change, int& echoAt) {
        Engine e; e.setSampleRate (kRate);
        Controller c (e);
        GraphSpec g; g.master = 1.0f;
        g.tempo = change ? std::vector<TempoSeg> { { 0, 120.0 }, { 24000, 90.0 } } : std::vector<TempoSeg> { { 0, 120.0 } };
        TrackSpec t; t.id = "a"; t.gain = 1.0f;
        Clip s; s.start = 48000; s.length = 480; s.source = Source::Sine; s.freq = 1000.0f; s.amp = 0.5f; t.clips.push_back (s);
        g.tracks.push_back (t);
        CHECK (c.setGraph (g).empty(), "setGraph with a tempo map");
        InsertSpec d; d.type = (uint8_t) FxType::Delay; defaultParams (FxType::Delay, d.p.data());
        d.p[1] = 0; d.p[2] = 20000; d.p[4] = 1; d.p[5] = 9; d.mix = 1.0f;
        CHECK (c.setInsert ("a", 0, d).empty(), "setInsert synced delay");
        CHECK (c.play (0).empty(), "play");
        Buf out; out.l.assign (96000, 0.0f); out.r.assign (96000, 0.0f);
        gAllocs.store (0);
        for (int f = 0; f < 96000; f += block)
        {
            const int k = std::min (block, 96000 - f);
            gRtGuard = true;
            e.render (out.l.data() + f, out.r.data() + f, k);
            gRtGuard = false;
        }
        CHECK (gAllocs.load() == 0, "no allocation in render with a synced delay");
        echoAt = firstAbove (out.l, 0, 1e-4f);
        return hashBuf (out);
    };
    int e480 = 0, e64 = 0, e128 = 0, eC = 0;
    const uint64_t h480 = render (480, false, e480), h64 = render (64, false, e64), h128 = render (128, false, e128);
    CHECK (h480 == h64 && h480 == h128, "engine render identical at 64 / 128 / 480 frames");
    std::printf ("  echo of a clip at 48000: %d (120 BPM), %d (90 BPM from 24000)\n", e480, (render (480, true, eC), eC));
    CHECK (std::abs (e480 - (48000 + 12000)) <= 2, "engine echo at 250 ms (120 BPM)");
    CHECK (std::abs (eC - (48000 + 16000)) <= 2, "engine echo at 333.33 ms (90 BPM)");
    GraphSpec bad; bad.tempo = { { 0, 120.0 }, { 0, 90.0 } };
    Engine e; e.setSampleRate (kRate); Controller c (e);
    CHECK (! c.setGraph (bad).empty(), "tempo map must be strictly increasing");
    bad.tempo = { { 0, 5.0 } };
    CHECK (! c.setGraph (bad).empty(), "tempo below 20 BPM refused");
}

// In-place radix-2 FFT (n a power of two).
static void fftInPlace (std::vector<double>& re, std::vector<double>& im)
{
    const size_t n = re.size();
    for (size_t i = 1, j = 0; i < n; ++i)
    {
        size_t bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) { std::swap (re[i], re[j]); std::swap (im[i], im[j]); }
    }
    for (size_t len = 2; len <= n; len <<= 1)
    {
        const double ang = -6.283185307179586 / (double) len;
        for (size_t i = 0; i < n; i += len)
            for (size_t k = 0; k < len / 2; ++k)
            {
                const double c = std::cos (ang * (double) k), s = std::sin (ang * (double) k);
                const double xr = re[i + k + len / 2] * c - im[i + k + len / 2] * s, xi = re[i + k + len / 2] * s + im[i + k + len / 2] * c;
                re[i + k + len / 2] = re[i + k] - xr; im[i + k + len / 2] = im[i + k] - xi;
                re[i + k] += xr; im[i + k] += xi;
            }
    }
}

// Largest non-harmonic component in 0..20 kHz relative to the fundamental, dBc: a bin-centred sine through the saturation,
// rectangular window over an exact number of periods (so every true harmonic and every alias lands on its own bin).
static double satAliasDbc (int os, double ampDb, int mode = 0)
{
    const int N = 16384, k0 = 3413, settle = 8192; // k0 * 48000 / 16384 = 9997.6 Hz
    float p[kParams]; defaultParams (FxType::Saturation, p);
    p[0] = (float) mode; p[1] = 24; p[4] = 0; p[5] = (float) os;
    Buf b = sineBuf (k0 * kRate / N, std::pow (10.0, ampDb / 20.0), N + settle);
    runT (FxType::Saturation, p, b, 512);
    std::vector<double> re (b.l.begin() + settle, b.l.end()), im ((size_t) N, 0.0);
    fftInPlace (re, im);
    auto mag = [&] (int k) { return std::hypot (re[(size_t) k], im[(size_t) k]); };
    const int top = (int) (20000.0 * N / kRate);
    double worst = 0;
    for (int k = 1; k <= top; ++k)
        if (std::abs (k - k0) > 1 && std::abs (k - 2 * k0) > 1) worst = std::max (worst, mag (k));
    return 20.0 * std::log10 ((worst + 1e-30) / mag (k0));
}

// AU-creative-fx: amp (18) and cabinet (19): latency fixtures, response, bounded output, offline == RT for any block size.
static void testAmpCabinet()
{
    std::printf ("amp + cabinet\n");
    for (int os : { 1, 2, 4, 8 })
    {
        float p[kParams]; defaultParams (FxType::Amp, p);
        p[0] = 0; p[1] = 0; p[7] = (float) os;
        const int lat = latencyFor (FxType::Amp, p, kRate);
        CHECK (lat == oversampleLatency (os), "amp latency = the oversampling cascade");
        if (os == 8) continue;
        Buf imp; imp.l.assign (512, 0.0f); imp.r.assign (512, 0.0f); imp.l[10] = imp.r[10] = 0.25f;
        runT (FxType::Amp, p, imp, 64);
        CHECK (peakIndex (imp.l, 0, 512) == 10 + lat, "amp impulse peak at the reported latency");
    }
    {
        float p[kParams]; defaultParams (FxType::Cabinet, p);
        CHECK (latencyFor (FxType::Cabinet, p, kRate) == 0, "cabinet reports no latency");
        Buf imp; imp.l.assign (512, 0.0f); imp.r.assign (512, 0.0f); imp.l[10] = imp.r[10] = 0.25f;
        runT (FxType::Cabinet, p, imp, 64);
        bool fin = true; for (float v : imp.l) fin = fin && std::isfinite (v);
        CHECK (fin, "cabinet impulse response finite");
    }
    // cabinet voicing: the low-pass takes the fizz out (10 kHz well below 1 kHz), the high-pass the rumble (40 Hz below 1 kHz)
    for (int m = 0; m < 5; ++m)
    {
        const std::vector<std::pair<int, float>> set = { { 0, (float) m } };
        const double mid = gainDb (FxType::Cabinet, set, 1000.0), hi = gainDb (FxType::Cabinet, set, 10000.0), lo = gainDb (FxType::Cabinet, set, 30.0);
        std::printf ("  cabinet %d: 30 Hz %.1f dB, 1 kHz %.1f dB, 10 kHz %.1f dB\n", m, lo, mid, hi);
        CHECK (hi < mid - 15.0, "cabinet: 10 kHz at least 15 dB below 1 kHz");
        CHECK (lo < mid - 6.0, "cabinet: 30 Hz at least 6 dB below 1 kHz");
    }
    // amp tone stack (clean voicing, gain 0): treble +12 lifts 8 kHz, bass +12 lifts 60 Hz
    {
        const double flat = gainDb (FxType::Amp, { { 0, 0 }, { 1, 0 }, { 7, 1 } }, 8000.0, 0.05);
        const double tre = gainDb (FxType::Amp, { { 0, 0 }, { 1, 0 }, { 4, 12 }, { 7, 1 } }, 8000.0, 0.05);
        CHECK (tre > flat + 8.0, "amp treble +12 dB lifts 8 kHz");
        const double lowFlat = gainDb (FxType::Amp, { { 0, 0 }, { 1, 0 }, { 5, 20 }, { 7, 1 } }, 60.0, 0.05);
        const double lowBass = gainDb (FxType::Amp, { { 0, 0 }, { 1, 0 }, { 2, 12 }, { 5, 20 }, { 7, 1 } }, 60.0, 0.05);
        CHECK (lowBass > lowFlat + 8.0, "amp bass +12 dB lifts 60 Hz");
    }
    // offline == RT, finite and bounded, for every voicing / cabinet model and any block size
    bool same = true;
    for (int v = 0; v < 5; ++v)
        for (int os : { 1, 2, 4 })
        {
            const FxType t = v < 4 ? FxType::Amp : FxType::Cabinet;
            float p[kParams]; defaultParams (t, p);
            if (t == FxType::Amp) { p[0] = (float) v; p[1] = 36; p[2] = 4; p[4] = -3; p[7] = (float) os; }
            else { p[0] = (float) (os + 1); p[1] = 3; }
            Buf ref = noiseBuf (20000);
            runT (t, p, ref, 480);
            for (int block : { 64, 128, 333 })
            {
                Buf b = noiseBuf (20000);
                runT (t, p, b, block);
                same = same && hashBuf (b) == hashBuf (ref);
            }
            bool fin = true; for (float x : ref.l) fin = fin && std::isfinite (x) && std::fabs (x) < 8.0f;
            CHECK (fin, "amp/cabinet output finite and bounded");
        }
    CHECK (same, "amp + cabinet: offline == RT for any block size (bit-identical)");
}

// MX-effects-pack: phaser (20), auto-filter (21), transient shaper (22), stereo imager (23), bitcrusher (24).
static void testCreativeFx()
{
    std::printf ("creative fx (phaser, auto-filter, transient, imager, crusher)\n");
    const FxType all[5] = { FxType::Phaser, FxType::AutoFilter, FxType::Transient, FxType::Imager, FxType::Crusher };
    // ids are append-only, no latency, defaults finite, offline == RT for any block size (bit-identical), bounded output
    CHECK ((int) FxType::Phaser == 20 && (int) FxType::Crusher == 24 && kTypeCount == 25, "type ids 20..24, kTypeCount 25");
    for (FxType t : all)
    {
        float p[kParams]; defaultParams (t, p);
        CHECK (latencyFor (t, p, kRate) == 0, "creative insert reports no latency");
        CHECK (! needsHeavy (t), "creative insert needs no heavy buffer");
        Buf ref = noiseBuf (20000);
        runT (t, p, ref, 480);
        bool same = true, fin = true;
        for (int block : { 1, 64, 333, 4096 })
        {
            Buf b = noiseBuf (20000);
            runT (t, p, b, block);
            same = same && hashBuf (b) == hashBuf (ref);
        }
        for (size_t i = 0; i < ref.l.size(); ++i) fin = fin && std::isfinite (ref.l[i]) && std::isfinite (ref.r[i]) && std::fabs (ref.l[i]) < 4.0f;
        CHECK (same, "creative insert: identical output for any block size");
        CHECK (fin, "creative insert: finite and bounded");
    }
    // phaser: an all-pass cascade keeps the level (no feedback), differs from the input, and a synced LFO at 120 bpm / 1 bar = 0.5 Hz
    {
        float p[kParams]; defaultParams (FxType::Phaser, p); p[4] = 0; p[0] = 0.5f;
        Buf b = noiseBuf (48000); const Buf in = b;
        runT (FxType::Phaser, p, b, 512);
        CHECK_NEAR (rmsDb (b.l, 4000, 48000) - rmsDb (in.l, 4000, 48000), 0.0, 0.5, "phaser (no feedback) keeps the level");
        CHECK (hashBuf (b) != hashBuf (in), "phaser changes the signal");
        float q[kParams]; for (int i = 0; i < kParams; ++i) q[i] = p[i];
        q[0] = 7; q[6] = 1; q[7] = 0; // manual rate is ignored when synced and a tempo map exists
        Buf s = noiseBuf (48000), m = noiseBuf (48000);
        runT (FxType::Phaser, q, s, 512, { TempoSeg { 0, 120.0 } });
        runT (FxType::Phaser, p, m, 512);
        CHECK (hashBuf (s) == hashBuf (m), "phaser sync: 1/1 at 120 bpm = 0.5 Hz");
        Buf u = noiseBuf (48000);
        runT (FxType::Phaser, q, u, 512); // no tempo map: the manual rate 7 Hz
        CHECK (hashBuf (u) != hashBuf (m), "phaser sync without a tempo map uses the manual rate");
    }
    // auto-filter: depth 0 is a plain 2nd-order filter (low-pass 1 kHz: flat below, steep above; band-pass: unity at the centre)
    {
        const std::vector<std::pair<int, float>> lp = { { 0, 0 }, { 1, 1000 }, { 2, 0 }, { 3, 0.7071f } };
        CHECK_NEAR (gainDb (FxType::AutoFilter, lp, 100), 0.0, 0.3, "auto-filter low-pass passes 100 Hz");
        CHECK_NEAR (gainDb (FxType::AutoFilter, lp, 1000), -3.0, 0.5, "auto-filter low-pass is -3 dB at the cutoff");
        CHECK (gainDb (FxType::AutoFilter, lp, 10000) < -30.0, "auto-filter low-pass cuts 10 kHz");
        const std::vector<std::pair<int, float>> bp = { { 0, 1 }, { 1, 1000 }, { 2, 0 }, { 3, 2 } };
        CHECK_NEAR (gainDb (FxType::AutoFilter, bp, 1000), 0.0, 0.5, "auto-filter band-pass is unity at the centre");
        CHECK (gainDb (FxType::AutoFilter, bp, 100) < -15.0, "auto-filter band-pass cuts 100 Hz");
        const std::vector<std::pair<int, float>> hp = { { 0, 2 }, { 1, 1000 }, { 2, 0 }, { 3, 0.7071f } };
        CHECK (gainDb (FxType::AutoFilter, hp, 100) < -30.0 && std::fabs (gainDb (FxType::AutoFilter, hp, 10000)) < 0.5, "auto-filter high-pass");
        // envelope follower: a loud input opens a low-pass further than a quiet one (more 3 kHz passes at the same filter)
        const std::vector<std::pair<int, float>> env = { { 0, 0 }, { 1, 500 }, { 2, 1 }, { 3, 0.7071f }, { 8, 1 } };
        CHECK (gainDb (FxType::AutoFilter, env, 3000, 0.4) > gainDb (FxType::AutoFilter, env, 3000, 0.01) + 6.0, "auto-filter envelope: louder input opens the filter");
    }
    // transient shaper: defaults 0/0/0 are a bit-exact passthrough; attack +12 dB lifts the onset of a steady tone, sustain -12 dB
    // lowers the held part; the level of the input does not matter
    {
        float p[kParams]; defaultParams (FxType::Transient, p); p[0] = 0;
        Buf b = noiseBuf (8000); const Buf in = b;
        runT (FxType::Transient, p, b, 100);
        CHECK (hashBuf (b) == hashBuf (in), "transient shaper at 0 / 0 / 0 dB is a bit-exact passthrough");
        auto burst = [] (double amp) { Buf x = sineBuf (1000.0, amp, 24000); for (int i = 0; i < 2400; ++i) { x.l[(size_t) i] = x.r[(size_t) i] = 0.0f; } return x; };
        auto peak = [] (const Buf& x, int a, int e) { double m = 0; for (int i = a; i < e; ++i) m = std::max (m, (double) std::fabs (x.l[(size_t) i])); return m; };
        float up[kParams]; defaultParams (FxType::Transient, up); up[0] = 12; up[1] = 0;
        Buf o1 = burst (0.25); runT (FxType::Transient, up, o1, 256);
        Buf o2 = burst (0.025); runT (FxType::Transient, up, o2, 256);
        const double on1 = peak (o1, 2400, 2400 + 480) / 0.25, tail1 = peak (o1, 20000, 24000) / 0.25;
        const double on2 = peak (o2, 2400, 2400 + 480) / 0.025;
        CHECK (on1 > 1.8 && tail1 < 1.1, "transient shaper: attack +12 dB lifts the onset, the held tone returns to unity");
        CHECK_NEAR (on1, on2, 0.1, "transient shaper is level independent");
        float dn[kParams]; defaultParams (FxType::Transient, dn); dn[0] = 0; dn[1] = -12;
        Buf o3 = burst (0.25); runT (FxType::Transient, dn, o3, 256);
        CHECK (peak (o3, 2400, 2400 + 96) / 0.25 > 0.5, "transient shaper: sustain cut leaves the first milliseconds");
    }
    // stereo imager: unity settings keep the level (all-pass sum) and a mono input mono; width 0 makes mono; a side-only low band
    // is removed by low width 0
    {
        float p[kParams]; defaultParams (FxType::Imager, p);
        Buf b = noiseBuf (48000); const Buf in = b;
        runT (FxType::Imager, p, b, 333);
        CHECK_NEAR (rmsDb (b.l, 4000, 48000) - rmsDb (in.l, 4000, 48000), 0.0, 0.2, "stereo imager at 100 % / 0 dB keeps the level (left)");
        CHECK_NEAR (rmsDb (b.r, 4000, 48000) - rmsDb (in.r, 4000, 48000), 0.0, 0.2, "stereo imager at 100 % / 0 dB keeps the level (right)");
        Buf mo = sineBuf (1000.0, 0.25, 4800); runT (FxType::Imager, p, mo, 333);
        double dm = 0; for (size_t i = 0; i < mo.l.size(); ++i) dm = std::max (dm, (double) std::fabs (mo.l[i] - mo.r[i]));
        CHECK (dm < 1.0e-6, "stereo imager keeps a mono input mono");
        float w0[kParams]; defaultParams (FxType::Imager, w0); w0[0] = w0[1] = w0[2] = 0;
        Buf m = noiseBuf (20000); runT (FxType::Imager, w0, m, 333);
        double d = 0; for (size_t i = 0; i < m.l.size(); ++i) d = std::max (d, (double) std::fabs (m.l[i] - m.r[i]));
        CHECK (d < 1.0e-6, "stereo imager width 0 in every band = mono");
        // 60 Hz out of phase between the channels: only the low band carries it
        Buf s = sineBuf (60.0, 0.25, 24000); for (auto& v : s.r) v = -v;
        float lo[kParams]; defaultParams (FxType::Imager, lo); lo[0] = 0;
        Buf so = s; runT (FxType::Imager, lo, so, 512);
        CHECK (rmsDb (so.l, 12000, 24000) < rmsDb (s.l, 12000, 24000) - 30.0, "stereo imager: low width 0 removes side content below the crossover");
        float wide[kParams]; defaultParams (FxType::Imager, wide); wide[2] = 200;
        Buf hs = sineBuf (8000.0, 0.1, 24000); for (auto& v : hs.r) v = -0.5f * v;
        Buf ho = hs; runT (FxType::Imager, wide, ho, 512);
        CHECK (rmsDb (ho.l, 12000, 24000) > rmsDb (hs.l, 12000, 24000) + 2.0, "stereo imager: high width 200 % widens the highs");
    }
    // bitcrusher: bits quantise to 2^(bits-1) levels, the factor holds samples, 24 bits + factor 1 = passthrough
    {
        float p[kParams]; defaultParams (FxType::Crusher, p); p[0] = 3; p[1] = 1;
        Buf b = sineBuf (440.0, 0.9, 4800);
        runT (FxType::Crusher, p, b, 128);
        bool grid = true; for (float v : b.l) grid = grid && std::fabs (v * 4.0f - std::round (v * 4.0f)) < 1.0e-6f;
        CHECK (grid, "bitcrusher 3 bits: every output is a multiple of 1/4");
        float h[kParams]; defaultParams (FxType::Crusher, h); h[0] = 24; h[1] = 4;
        Buf c = sineBuf (440.0, 0.5, 4800); const Buf cin = c;
        runT (FxType::Crusher, h, c, 128);
        bool held = true; for (size_t i = 0; i < c.l.size(); ++i) held = held && c.l[i] == cin.l[i - i % 4];
        CHECK (held, "bitcrusher factor 4: each input sample is held for 4 frames");
        float off[kParams]; defaultParams (FxType::Crusher, off); off[0] = 24; off[1] = 1;
        Buf d = noiseBuf (5000); const Buf din = d;
        runT (FxType::Crusher, off, d, 128);
        CHECK (hashBuf (d) == hashBuf (din), "bitcrusher 24 bits, factor 1, no drive/smoothing/gain is a bit-exact passthrough");
        CHECK (gainDb (FxType::Crusher, { { 0, 24 }, { 3, 2000 } }, 10000) < -10.0, "bitcrusher smoothing low-pass cuts 10 kHz");
    }
}

static void testSaturation()
{
    std::printf ("saturation\n");
    for (int os : { 1, 2, 4 })
    {
        float p[kParams]; defaultParams (FxType::Saturation, p);
        p[1] = 0; p[5] = (float) os;
        const int lat = latencyFor (FxType::Saturation, p, kRate);
        CHECK (lat == (os == 1 ? 0 : (os == 2 ? 43 : 50)), "saturation latency 0 / 43 / 50 frames at 1x / 2x / 4x");
        // (a) drive 0 dB, soft clip: the output is the input delayed by the latency (residual below -100 dBFS)
        double worst = 0;
        for (double f : { 1000.0, 15000.0 })
        {
            Buf b = sineBuf (f, 0.25, 24000);
            const Buf in = b;
            runT (FxType::Saturation, p, b, 512);
            for (int i = 2000; i < 24000; ++i)
                worst = std::max ({ worst, std::fabs ((double) b.l[(size_t) i] - in.l[(size_t) (i - lat)]), std::fabs ((double) b.r[(size_t) i] - in.r[(size_t) (i - lat)]) });
        }
        std::printf ("  drive 0 dB soft clip %dx: residual %.1f dBFS (1 kHz + 15 kHz at -12 dBFS, latency %d)\n", os, 20.0 * std::log10 (worst + 1e-30), lat);
        CHECK (worst < 1.0e-5, "(a) drive 0 dB soft clip transparent within -100 dBFS");
        // an impulse comes out exactly `lat` frames later
        Buf imp; imp.l.assign (512, 0.0f); imp.r.assign (512, 0.0f); imp.l[10] = imp.r[10] = 0.25f;
        runT (FxType::Saturation, p, imp, 64);
        CHECK (peakIndex (imp.l, 0, 512) == 10 + lat, "saturation impulse peak at the reported latency");
    }
    // (b) aliasing at +24 dB drive: 4x must stay below -60 dBc in 0..20 kHz; 1x / 2x and a hotter input are printed for scale
    for (double amp : { -18.0, -12.0, -6.0 })
    {
        const double a1 = satAliasDbc (1, amp), a2 = satAliasDbc (2, amp), a4 = satAliasDbc (4, amp);
        std::printf ("  aliasing, 10 kHz at %.0f dBFS +24 dB drive, soft clip: 1x %.1f dBc, 2x %.1f dBc, 4x %.1f dBc\n", amp, a1, a2, a4);
        if (amp == -18.0) CHECK (a4 < -60.0 && a4 < a1 - 20.0, "(b) 4x oversampling: aliasing below -60 dBc");
    }
    std::printf ("  aliasing 4x, -18 dBFS: tape %.1f dBc, tube %.1f dBc, hard clip %.1f dBc\n", satAliasDbc (4, -18, 1), satAliasDbc (4, -18, 2), satAliasDbc (4, -18, 3));
    // (c) offline == RT: every mode / factor / tone gives the same output for any block size
    bool same = true;
    for (int mode = 0; mode < 4; ++mode)
        for (int os : { 1, 2, 4 })
        {
            float p[kParams]; defaultParams (FxType::Saturation, p);
            p[0] = (float) mode; p[1] = 18; p[2] = mode % 2 ? 4.0f : -3.0f; p[3] = -2; p[5] = (float) os;
            Buf ref = noiseBuf (20000);
            runT (FxType::Saturation, p, ref, 480);
            for (int block : { 64, 128, 333 })
            {
                Buf b = noiseBuf (20000);
                runT (FxType::Saturation, p, b, block);
                same = same && hashBuf (b) == hashBuf (ref);
            }
            bool fin = true; for (float v : ref.l) fin = fin && std::isfinite (v) && std::fabs (v) < 4.0f;
            CHECK (fin, "saturation output finite and bounded");
        }
    CHECK (same, "(c) saturation: offline == RT for any block size (bit-identical, 4 modes x 1/2/4x)");
    // 8x: oversample_test.h
    // auto gain keeps a signal below the knee at its level; the tube DC offset is removed
    {
        const double g = gainDb (FxType::Saturation, { { 1, 12 }, { 5, 1 } }, 1000.0, 0.01);
        std::printf ("  auto gain at +12 dB drive, -40 dBFS: %.4f dB\n", g);
        CHECK (std::fabs (g) < 0.01, "auto gain: level kept below the knee");
        Buf b = sineBuf (200.0, 0.5, 96000);
        run (FxType::Saturation, { { 0, 2 }, { 1, 18 }, { 5, 1 } }, b);
        double mean = 0; for (int i = 48000; i < 96000; ++i) mean += b.l[(size_t) i];
        mean /= 48000.0;
        CHECK (std::fabs (mean) < 1.0e-3, "tube mode: DC offset removed");
    }
}

#include "oversample_test.h"

static void testUtility()
{
    std::printf ("utility\n");
    // the shared fixture vectors from test/stereoWidth.test.ts (the TypeScript reference), one fresh insert per row
    int rows = 0, bad = 0;
    if (FILE* f = std::fopen (MM_FIXTURES_DIR "/inserts/stereo-width-vectors.txt", "r"))
    {
        char line[512];
        while (std::fgets (line, sizeof (line), f) != nullptr)
        {
            if (line[0] == '#' || line[0] == '\n' || line[0] == '\r') continue;
            double l, r, w, inv, ol, orr;
            if (std::sscanf (line, "%lf %lf %lf %lf %lf %lf", &l, &r, &w, &inv, &ol, &orr) != 6) { ++bad; continue; }
            float p[kParams]; defaultParams (FxType::Utility, p);
            p[2] = (float) w; p[3] = p[4] = (float) inv;
            float L = (float) l, R = (float) r;
            Fx fx; Meter m;
            fx.process (FxType::Utility, p, &L, &R, 1, kRate, nullptr, m);
            if (L != (float) ol || R != (float) orr) { if (bad < 3) std::printf ("  mismatch: %s", line); ++bad; }
            ++rows;
        }
        std::fclose (f);
    }
    std::printf ("  stereo width vectors: %d rows, %d mismatches\n", rows, bad);
    CHECK (rows == 112 && bad == 0, "utility width/polarity == src/shared/music/stereoWidth.ts sample for sample");
    auto withP = [] (std::initializer_list<std::pair<int, float>> set) { std::vector<std::pair<int, float>> v (set); return v; };
    // default = bit-exact passthrough
    { Buf b = noiseBuf (4800); const Buf in = b; run (FxType::Utility, {}, b); CHECK (hashBuf (b) == hashBuf (in), "utility defaults are bit-transparent"); }
    // mono + invert right on L = R: silence
    {
        Buf b = noiseBuf (4800); b.r = b.l;
        run (FxType::Utility, withP ({ { 4, 1 }, { 5, 1 } }), b);
        bool zero = true; for (size_t i = 0; i < b.l.size(); ++i) zero = zero && b.l[i] == 0.0f && b.r[i] == 0.0f;
        CHECK (zero, "mono + invert right on L = R gives silence");
    }
    { Buf b = noiseBuf (4800); run (FxType::Utility, withP ({ { 0, -100 } }), b); bool z = true; for (float v : b.l) z = z && v == 0.0f; CHECK (z, "gain -100 dB = silence"); }
    { Buf b = noiseBuf (4800); const Buf in = b; run (FxType::Utility, withP ({ { 6, 1 } }), b); CHECK (b.l == in.r && b.r == in.l, "swap L/R exact"); }
    { Buf b = noiseBuf (4800); const Buf in = b; run (FxType::Utility, withP ({ { 1, 100 } }), b); bool ok = b.r == in.r; for (float v : b.l) ok = ok && v == 0.0f; CHECK (ok, "balance +100 %: right only, right at unity"); }
    CHECK_NEAR (gainDb (FxType::Utility, { { 0, 6 } }, 1000.0), 6.0, 0.001, "utility gain +6 dB");
    {
        Buf b; b.l.assign (48000, 0.5f); b.r.assign (48000, -0.25f);
        run (FxType::Utility, withP ({ { 7, 1 } }), b);
        CHECK (std::fabs (b.l[47999]) < 1.0e-3 && std::fabs (b.r[47999]) < 1.0e-3, "DC filter removes a constant offset within 1 s");
    }
    // offline == RT with every switch on and non-default levels
    {
        float p[kParams]; defaultParams (FxType::Utility, p);
        p[0] = -3; p[1] = -30; p[2] = 160; p[3] = 1; p[6] = 1; p[7] = 1;
        Buf ref = noiseBuf (20000);
        runT (FxType::Utility, p, ref, 480);
        bool same = true;
        for (int block : { 64, 128, 333 }) { Buf b = noiseBuf (20000); runT (FxType::Utility, p, b, block); same = same && hashBuf (b) == hashBuf (ref); }
        CHECK (same, "utility: offline == RT for any block size (bit-identical)");
    }
}

// Engine: saturation 4x + utility in a track chain: the chain reports the oversampling latency, renders at 64 / 128 / 480
// frames are identical, and render allocates nothing.
static void testSatUtilityEngine()
{
    std::printf ("engine: saturation + utility chain, latency, block-size independent, no allocation\n");
    auto render = [] (int block, int& latency) {
        Engine e; e.setSampleRate (kRate);
        Controller c (e);
        GraphSpec g; g.master = 1.0f;
        TrackSpec t; t.id = "a"; t.gain = 1.0f;
        Clip s; s.start = 0; s.length = 96000; s.source = Source::Sine; s.freq = 440.0f; s.amp = 0.5f; t.clips.push_back (s);
        g.tracks.push_back (t);
        CHECK (c.setGraph (g).empty(), "setGraph");
        InsertSpec sat; sat.type = (uint8_t) FxType::Saturation; defaultParams (FxType::Saturation, sat.p.data()); sat.p[1] = 12; sat.p[5] = 4; sat.mix = 1.0f;
        InsertSpec ut; ut.type = (uint8_t) FxType::Utility; defaultParams (FxType::Utility, ut.p.data()); ut.p[2] = 150; ut.p[1] = 20; ut.mix = 1.0f;
        CHECK (c.setInsert ("a", 0, sat).empty() && c.setInsert ("a", 1, ut).empty(), "setInsert saturation + utility");
        latency = c.chainLatency ("a", kRate);
        CHECK (c.play (0).empty(), "play");
        Buf out; out.l.assign (96000, 0.0f); out.r.assign (96000, 0.0f);
        gAllocs.store (0);
        for (int f = 0; f < 96000; f += block)
        {
            const int k = std::min (block, 96000 - f);
            gRtGuard = true;
            e.render (out.l.data() + f, out.r.data() + f, k);
            gRtGuard = false;
        }
        CHECK (gAllocs.load() == 0, "no allocation in render with saturation 4x + utility");
        return hashBuf (out);
    };
    int l480 = 0, l64 = 0, l128 = 0;
    const uint64_t h480 = render (480, l480), h64 = render (64, l64), h128 = render (128, l128);
    std::printf ("  chain latency %d frames\n", l480);
    CHECK (l480 == 50, "chain reports the 4x oversampling latency (50 frames)");
    CHECK (h480 == h64 && h480 == h128, "engine render identical at 64 / 128 / 480 frames");
}

// Level of the f Hz component of v[from..to) in dBFS (single-bin DFT; the window holds a whole number of periods).
static double toneDb (const std::vector<float>& v, double f, int from, int to)
{
    double re = 0, im = 0;
    for (int i = from; i < to; ++i)
    {
        const double w = 6.283185307179586 * f * i / kRate;
        re += v[(size_t) i] * std::cos (w); im += v[(size_t) i] * std::sin (w);
    }
    return 20.0 * std::log10 (2.0 * std::hypot (re, im) / (to - from) + 1e-30);
}

// De-esser (type 15): transparent below the threshold, range-limited reduction above it, split mode leaves the lows alone,
// listen outputs the detector band, block-size independent, and no allocation or latency in an engine chain.
static void testDeEsser()
{
    std::printf ("de-esser\n");
    CHECK (latencyFor (FxType::DeEsser, kRate) == 0, "de-esser reports no latency");
    // (a) below the threshold (-30 dB): split and wideband give the input back bit for bit
    for (float mode : { 0.0f, 1.0f })
    {
        Buf b = sineBuf (7000.0, 0.01, 24000);
        b.l[100] = b.r[100] = 0.02f; // a click below the threshold too
        const Buf in = b;
        run (FxType::DeEsser, { { 4, mode } }, b, 333);
        CHECK (hashBuf (b) == hashBuf (in), "(a) de-esser below the threshold: output == input (bit-identical)");
        Buf low = sineBuf (300.0, 0.5, 24000);
        const Buf lowIn = low;
        run (FxType::DeEsser, { { 4, mode } }, low);
        CHECK (hashBuf (low) == hashBuf (lowIn), "(a) a loud 300 Hz tone does not trigger the de-esser (bit-identical)");
    }
    // (b) wideband: an 8 kHz tone at -10 dBFS with threshold -30 dB is pulled down by the full range (6 dB, then 12 dB)
    for (float range : { 6.0f, 12.0f })
    {
        const double g = gainDb (FxType::DeEsser, { { 2, range }, { 4, 1 } }, 8000.0, 0.316);
        std::printf ("  wideband, 8 kHz at -10 dBFS, range %.0f dB: %.2f dB\n", range, g);
        CHECK (std::fabs (g + range) < 0.5, "(b) wideband reduction = range when far over the threshold");
    }
    // (c) split: 300 Hz + 9 kHz, both -10 dBFS: the 9 kHz part loses about the range, the 300 Hz part stays within 0.1 dB
    {
        Buf b; b.l.resize (48000); b.r.resize (48000);
        for (int i = 0; i < 48000; ++i)
            b.l[(size_t) i] = b.r[(size_t) i] = (float) (0.316 * std::sin (6.283185307179586 * 300.0 * i / kRate) + 0.316 * std::sin (6.283185307179586 * 9000.0 * i / kRate));
        const Buf in = b;
        run (FxType::DeEsser, { { 2, 6 } }, b);
        const double lo = toneDb (b.l, 300.0, 24000, 48000) - toneDb (in.l, 300.0, 24000, 48000);
        const double hi = toneDb (b.l, 9000.0, 24000, 48000) - toneDb (in.l, 9000.0, 24000, 48000);
        std::printf ("  split, 300 Hz + 9 kHz at -10 dBFS, range 6 dB: 300 Hz %.3f dB, 9 kHz %.2f dB\n", lo, hi);
        CHECK (std::fabs (lo) < 0.1, "(c) split mode keeps the 300 Hz part");
        CHECK (hi < -4.0 && hi > -7.0, "(c) split mode reduces the 9 kHz part by about the range");
    }
    // (d) listen: the output is the detector band (9 kHz passes, 300 Hz is gone)
    {
        const double hi = gainDb (FxType::DeEsser, { { 5, 1 } }, 9000.0, 0.1), lo = gainDb (FxType::DeEsser, { { 5, 1 } }, 300.0, 0.1);
        std::printf ("  listen: 9 kHz %.2f dB, 300 Hz %.1f dB\n", hi, lo);
        CHECK (std::fabs (hi) < 1.0 && lo < -80.0, "(d) listen outputs only the band above the frequency");
    }
    // (e) offline == RT: any block size gives the same output (both modes, a loud noise that keeps the detector busy)
    bool same = true;
    for (float mode : { 0.0f, 1.0f })
    {
        float p[kParams]; defaultParams (FxType::DeEsser, p);
        p[1] = -40; p[2] = 10; p[4] = mode;
        Buf ref = noiseBuf (20000);
        runT (FxType::DeEsser, p, ref, 480);
        for (int block : { 64, 128, 333 })
        {
            Buf b = noiseBuf (20000);
            runT (FxType::DeEsser, p, b, block);
            same = same && hashBuf (b) == hashBuf (ref);
        }
    }
    CHECK (same, "(e) de-esser: offline == RT for any block size (bit-identical, split + wideband)");
    // (f) engine chain: no latency, no allocation, identical at 64 / 480 frames
    auto render = [] (int block, int& latency) {
        Engine e; e.setSampleRate (kRate);
        Controller c (e);
        GraphSpec g; g.master = 1.0f;
        TrackSpec t; t.id = "a"; t.gain = 1.0f;
        Clip s; s.start = 0; s.length = 48000; s.source = Source::Sine; s.freq = 7500.0f; s.amp = 0.5f; t.clips.push_back (s);
        g.tracks.push_back (t);
        CHECK (c.setGraph (g).empty(), "setGraph");
        InsertSpec de; de.type = (uint8_t) FxType::DeEsser; defaultParams (FxType::DeEsser, de.p.data()); de.mix = 1.0f;
        CHECK (c.setInsert ("a", 0, de).empty(), "setInsert de-esser");
        latency = c.chainLatency ("a", kRate);
        CHECK (c.play (0).empty(), "play");
        Buf out; out.l.assign (48000, 0.0f); out.r.assign (48000, 0.0f);
        gAllocs.store (0);
        for (int f = 0; f < 48000; f += block)
        {
            gRtGuard = true;
            e.render (out.l.data() + f, out.r.data() + f, std::min (block, 48000 - f));
            gRtGuard = false;
        }
        CHECK (gAllocs.load() == 0, "no allocation in render with a de-esser");
        return hashBuf (out);
    };
    int l480 = -1, l64 = -1;
    const uint64_t h480 = render (480, l480), h64 = render (64, l64);
    CHECK (l480 == 0 && l64 == 0, "engine: de-esser chain latency 0");
    CHECK (h480 == h64, "engine: de-esser render identical at 64 / 480 frames");
}

// Convolution reverb in the engine: latency, block-size independence, no allocation, IR swap during playback (crossfade, no
// click, no allocation on the audio thread), retiring the previous IR, removal frees the memory, unchanged IR = no rebuild.
static void testConvEngine()
{
    std::printf ("engine: convolution reverb\n");
    const int total = 96000;
    auto setup = [] (Engine& e, Controller& c) {
        e.setSampleRate (kRate);
        GraphSpec g; g.master = 1.0f;
        TrackSpec t; t.id = "a"; t.gain = 1.0f;
        Clip s; s.start = 0; s.length = 96000; s.source = Source::Sine; s.freq = 440.0f; s.amp = 0.5f; t.clips.push_back (s);
        g.tracks.push_back (t);
        CHECK (c.setGraph (g).empty(), "setGraph");
    };
    auto convSpec = [] (int ir) {
        InsertSpec s; s.type = (uint8_t) FxType::ConvReverb; defaultParams (FxType::ConvReverb, s.p.data()); s.p[0] = (float) ir; s.p[1] = 12; s.mix = 0.5f;
        return s;
    };
    // swapAt < 0: one IR all along; else the IR changes to the concert hall before frame swapAt
    auto render = [&] (int block, int swapAt, int& latency, Buf& out, bool& allocFree) {
        Engine e; Controller c (e); setup (e, c);
        CHECK (c.setInsert ("a", 0, convSpec (1)).empty(), "setInsert convolution reverb");
        latency = c.chainLatency ("a", kRate);
        CHECK (c.play (0).empty(), "play");
        out.l.assign ((size_t) total, 0.0f); out.r.assign ((size_t) total, 0.0f);
        gAllocs.store (0);
        for (int f = 0; f < total; f += block)
        {
            if (swapAt >= 0 && f <= swapAt && swapAt < f + block) CHECK (c.setInsert ("a", 0, convSpec (2)).empty(), "IR change while playing");
            const int k = std::min (block, total - f);
            gRtGuard = true;
            e.render (out.l.data() + f, out.r.data() + f, k);
            gRtGuard = false;
        }
        allocFree = gAllocs.load() == 0;
        if (swapAt >= 0)
        {
            // detached once the crossfade is over, freed 2 rendered blocks later
            float scratch[2][128];
            for (int k = 0; k < 4; ++k) { e.collectConv(); e.render (scratch[0], scratch[1], 128); }
            e.collectConv();
            CHECK (e.convRetiring() == 0, "the previous IR is detached and freed after the crossfade");
        }
        return hashBuf (out);
    };
    int l480 = 0, l64 = 0, l128 = 0;
    Buf o480, o64, o128;
    bool a480 = false, a64 = false, a128 = false;
    const uint64_t h480 = render (480, -1, l480, o480, a480), h64 = render (64, -1, l64, o64, a64), h128 = render (128, -1, l128, o128, a128);
    CHECK (a480 && a64 && a128, "no allocation in render with a convolution reverb");
    CHECK (l480 == mmconv::kLat, "chain reports the convolution latency (128 frames)");
    CHECK (h480 == h64 && h480 == h128, "engine render identical at 64 / 128 / 480 frames");
    double peak = 0;
    bool finite = true;
    for (int i = 0; i < total; ++i) { peak = std::max (peak, (double) std::fabs (o128.l[(size_t) i])); finite = finite && std::isfinite (o128.l[(size_t) i]); }
    CHECK (finite && peak > 0.1, "wet + dry output is finite and audible");

    // IR swap during playback: same allocation-free render, and no step larger than the steady signal makes
    Buf sw; int ls = 0; bool as = false;
    render (128, 48000, ls, sw, as);
    CHECK (as, "IR change: no allocation on the audio thread");
    auto maxStep = [&] (int from, int to) {
        double m = 0;
        for (int i = from + 1; i < to; ++i) m = std::max (m, (double) std::fabs (sw.l[(size_t) i] - sw.l[(size_t) i - 1]));
        return m;
    };
    const double steady = maxStep (30000, 47000), around = maxStep (47900, 52000);
    std::printf ("  IR change: largest step %.4f around the change, %.4f before\n", around, steady);
    CHECK (around < 1.5 * steady, "IR change crossfades without a click");

    // unchanged IR settings keep the convolver; removal gives its memory back
    {
        Engine e; Controller c (e); setup (e, c);
        CHECK (c.setInsert ("a", 0, convSpec (3)).empty(), "setInsert cathedral");
        const int ci = c.nodeOf ("a");
        mmconv::Convolver* first = e.chain (ci).ins[0].conv.load();
        InsertSpec more = convSpec (3); more.p[6] = -3; more.p[3] = 150;
        CHECK (c.setInsert ("a", 0, more).empty(), "setInsert output / width");
        CHECK (e.chain (ci).ins[0].conv.load() == first && first != nullptr, "same IR: no rebuild");
        CHECK (e.convBytes() > 1000000, "cathedral IR held");
        CHECK (c.play (0).empty(), "play");
        Buf b; b.l.assign (4800, 0.0f); b.r.assign (4800, 0.0f);
        e.render (b.l.data(), b.r.data(), 4800);
        CHECK (c.setInsert ("a", 0, InsertSpec {}).empty(), "remove");
        for (int k = 0; k < 8; ++k) { e.render (b.l.data(), b.r.data(), 4800); e.collectConv(); }
        CHECK (e.chain (ci).ins[0].conv.load() == nullptr && e.convRetiring() == 0 && e.convBytes() == 0, "removed: convolver detached and freed");
    }
}

static void benchSatUtility()
{
    std::printf ("saturation / utility cpu\n");
    struct Case { const char* name; FxType t; std::vector<std::pair<int, float>> set; };
    const Case cases[] = {
        { "saturation soft 1x", FxType::Saturation, { { 1, 18 }, { 5, 1 } } },
        { "saturation soft 2x", FxType::Saturation, { { 1, 18 }, { 5, 2 } } },
        { "saturation soft 4x", FxType::Saturation, { { 1, 18 }, { 5, 4 } } },
        { "saturation tube 4x + tone", FxType::Saturation, { { 0, 2 }, { 1, 18 }, { 2, 3 }, { 5, 4 } } },
        { "utility (width 150, balance, DC filter)", FxType::Utility, { { 1, 20 }, { 2, 150 }, { 7, 1 } } },
    };
    for (auto& cs : cases)
        for (int block : { 64, 128, 512 })
        {
            Fx fx; Meter m; float p[kParams]; defaultParams (cs.t, p);
            for (auto& [i, v] : cs.set) p[i] = v;
            const int seconds = 5, total = (int) kRate * seconds;
            Buf x = noiseBuf (block);
            const Buf src = x;
            const auto t0 = std::chrono::steady_clock::now();
            for (int o = 0; o < total; o += block)
            {
                std::memcpy (x.l.data(), src.l.data(), sizeof (float) * (size_t) block);
                std::memcpy (x.r.data(), src.r.data(), sizeof (float) * (size_t) block);
                fx.process (cs.t, p, x.l.data(), x.r.data(), block, kRate, nullptr, m);
            }
            const double sec = std::chrono::duration<double> (std::chrono::steady_clock::now() - t0).count();
            std::printf ("  cpu %s 48000 Hz %d frames: %.3f %% of one core\n", cs.name, block, 100.0 * sec / seconds);
        }
}

// CPU per stereo instance (printed for the report; not a pass/fail figure, timing on a shared PC is noisy).
static void benchTimeFx()
{
    std::printf ("delay / reverb / modulation cpu\n");
    struct Case { const char* name; FxType t; std::vector<std::pair<int, float>> set; };
    const Case cases[] = {
        { "delay (synced, right offset)", FxType::Delay, { { 4, 1 }, { 6, 20 } } },
        { "reverb (decay 3 s, pre 40 ms, early 0.4, cuts)", FxType::Reverb, { { 3, 40 }, { 4, 3 }, { 5, 120 }, { 6, 9000 }, { 7, 0.4f } } },
        { "chorus (4 voices)", FxType::Chorus, { { 3, 4 } } },
        { "flanger", FxType::Flanger, {} },
    };
    const std::vector<TempoSeg> map { { 0, 120.0 } };
    std::vector<float> heavyStore ((size_t) kHeavyFrames * 2, 0.0f);
    for (auto& cs : cases)
        for (int block : { 64, 128, 512 })
        {
            Fx fx; Meter m; float p[kParams]; defaultParams (cs.t, p);
            for (auto& [i, v] : cs.set) p[i] = v;
            const int seconds = 5, total = (int) kRate * seconds;
            Buf x = noiseBuf (block);
            const Buf src = x;
            const auto t0 = std::chrono::steady_clock::now();
            for (int o = 0; o < total; o += block)
            {
                std::memcpy (x.l.data(), src.l.data(), sizeof (float) * (size_t) block);
                std::memcpy (x.r.data(), src.r.data(), sizeof (float) * (size_t) block);
                const TempoView tv { map.data(), 1, (int64_t) o };
                fx.process (cs.t, p, x.l.data(), x.r.data(), block, kRate, heavyStore.data(), m, nullptr, nullptr, &tv);
            }
            const double sec = std::chrono::duration<double> (std::chrono::steady_clock::now() - t0).count();
            std::printf ("  cpu %s 48000 Hz %d frames: %.3f %% of one core\n", cs.name, block, 100.0 * sec / seconds);
        }
}

// ---- convolution reverb engine (src/Convolver.h, src/ConvIr.h) -----------------------------------------------------------
static std::vector<float> xorNoise (uint32_t seed, int n, float amp)
{
    std::vector<float> v ((size_t) n);
    uint32_t s = seed;
    for (auto& x : v) { s ^= s << 13; s ^= s >> 17; s ^= s << 5; x = amp * (float) ((double) s / 2147483648.0 - 1.0); }
    return v;
}

// Runs a convolver over L/R in blocks of `block` (pre-delay `pre`), returns the output.
static Buf convRun (mmconv::Convolver& c, const Buf& in, int block, int pre = 0)
{
    Buf b = in;
    c.reset();
    const int n = (int) b.l.size();
    for (int o = 0; o < n; o += block) c.process (b.l.data() + o, b.r.data() + o, std::min (block, n - o), pre);
    return b;
}

// Direct convolution reference (double): output sample i of channel `out` (latency kLat included).
static double directAt (const std::vector<const std::vector<float>*>& ir, int irCh, const Buf& in, int out, int i)
{
    const int at = i - mmconv::kLat;
    if (at < 0) return 0.0;
    double y = 0;
    auto add = [&] (const std::vector<float>& h, const std::vector<float>& x) {
        const int kmax = std::min ((int) h.size() - 1, at);
        for (int k = 0; k <= kmax; ++k) y += (double) h[(size_t) k] * x[(size_t) (at - k)];
    };
    if (irCh == 1) add (*ir[0], out == 0 ? in.l : in.r);
    else if (irCh == 2) add (*ir[(size_t) out], out == 0 ? in.l : in.r);
    else { add (*ir[(size_t) out], in.l); add (*ir[(size_t) (2 + out)], in.r); } // L->out, R->out
    return y;
}

static void testConvolver()
{
    std::printf ("convolution engine\n");
    const int n = 40000;
    Buf in; in.l = xorNoise (11, n, 0.5f); in.r = xorNoise (12, n, 0.5f);
    struct Case { int ch, len; };
    for (const Case cs : { Case { 1, 3000 }, Case { 2, 20000 }, Case { 4, 18000 } }) // 3 stages for the longer ones
    {
        std::vector<std::vector<float>> h;
        for (int c = 0; c < cs.ch; ++c)
        {
            h.push_back (xorNoise (100 + (uint32_t) c, cs.len, 0.02f));
            for (int i = 0; i < cs.len; ++i) h.back()[(size_t) i] *= (float) std::exp (-3.0 * i / cs.len);
        }
        std::vector<const float*> ptr; std::vector<const std::vector<float>*> ref;
        for (auto& v : h) { ptr.push_back (v.data()); ref.push_back (&v); }
        auto conv = mmconv::Convolver::build (ptr.data(), cs.ch, cs.len, kRate);
        CHECK (conv != nullptr, "convolver builds");
        if (conv == nullptr) continue;
        const Buf a = convRun (*conv, in, 512);
        double maxErr = 0, peak = 0;
        for (int i = 0; i < n; i += 7)
            for (int o = 0; o < 2; ++o)
            {
                const double want = directAt (ref, cs.ch, in, o, i);
                const double got = o == 0 ? a.l[(size_t) i] : a.r[(size_t) i];
                maxErr = std::max (maxErr, std::fabs (got - want));
                peak = std::max (peak, std::fabs (want));
            }
        std::printf ("  %d ch, %d frames: max error %.2e (peak %.3f)\n", cs.ch, cs.len, maxErr, peak);
        CHECK (peak > 0.05 && maxErr < 1e-4 * std::max (1.0, peak), "partitioned convolution equals direct convolution (kLat late)");
        // block-size / segment independence: bit-identical
        bool same = true;
        for (int block : { 64, 100, 1, 4096 })
        {
            const Buf b = convRun (*conv, in, block);
            same = same && b.l == a.l && b.r == a.r;
        }
        CHECK (same, "bit-identical at 1 / 64 / 100 / 512 / 4096 frame blocks");
        // pre-delay shifts the wet signal by that many frames (the FFT frames then cut the input elsewhere, so equal to
        // float rounding, not bit for bit)
        const Buf d = convRun (*conv, in, 256, 500);
        double preErr = 0;
        for (int i = 500; i < n; ++i)
            preErr = std::max (preErr, (double) std::max (std::fabs (d.l[(size_t) i] - a.l[(size_t) (i - 500)]), std::fabs (d.r[(size_t) i] - a.r[(size_t) (i - 500)])));
        bool silentHead = true;
        int firstSound = -1;
        for (int i = 0; i < 500 + mmconv::kLat; ++i)
            if (std::fabs (d.l[(size_t) i]) > 1e-6f || std::fabs (d.r[(size_t) i]) > 1e-6f) { silentHead = false; if (firstSound < 0) firstSound = i; }
        std::printf ("  pre-delay 500: max error %.2e, silent head %d (first sound %d: %g)\n", preErr, (int) silentHead, firstSound,
                     firstSound >= 0 ? (double) d.l[(size_t) firstSound] : 0.0);
        CHECK (preErr < 1e-5 && silentHead,"pre-delay 500 frames = the same output 500 frames later");
        // no allocation on the audio path
        Buf x = in;
        gAllocs = 0; gRtGuard = true;
        for (int o = 0; o + 128 <= n; o += 128) conv->process (x.l.data() + o, x.r.data() + o, 128, 10);
        gRtGuard = false;
        CHECK (gAllocs.load() == 0, "process() does not allocate");
    }
    // refused inputs
    std::vector<float> longIr ((size_t) (12.0 * kRate) + 2, 0.0f); const float* lp = longIr.data();
    CHECK (mmconv::Convolver::build (&lp, 1, (int) longIr.size(), kRate) == nullptr, "an IR over 12 s is refused");
    CHECK (mmconv::Convolver::build (&lp, 3, 100, kRate) == nullptr, "3 channels are refused");
    CHECK (mmconv::Convolver::build (&lp, 1, 0, kRate) == nullptr, "an empty IR is refused");
    // impulse in -> the IR out (single sample IR = a pure kLat delay)
    {
        const float one = 1.0f; const float* op = &one;
        auto c = mmconv::Convolver::build (&op, 1, 1, kRate);
        Buf imp; imp.l.assign (1000, 0.0f); imp.r.assign (1000, 0.0f); imp.l[10] = 0.75f; imp.r[20] = -0.5f;
        const Buf o = convRun (*c, imp, 64);
        CHECK_NEAR (o.l[(size_t) (10 + mmconv::kLat)], 0.75, 1e-6, "unit IR: left impulse kLat frames later");
        CHECK_NEAR (o.r[(size_t) (20 + mmconv::kLat)], -0.5, 1e-6, "unit IR: right impulse kLat frames later");
    }
}

static void testBuiltinIrs()
{
    std::printf ("built-in impulse responses\n");
    for (int k = 0; k < mmconv::kBuiltinIrCount; ++k)
        for (double rate : { 44100.0, 48000.0, 96000.0 })
        {
            const auto a = mmconv::builtinIr (k, rate);
            const auto b = mmconv::builtinIr (k, rate);
            bool finite = a.channels == 2 && a.length() > 0 && a.length() <= (int) (12.0 * rate);
            double e0 = 0, e1 = 0;
            for (int i = 0; finite && i < a.length(); ++i)
            {
                finite = std::isfinite (a.ch[0][(size_t) i]) && std::isfinite (a.ch[1][(size_t) i]);
                e0 += (double) a.ch[0][(size_t) i] * a.ch[0][(size_t) i];
                e1 += (double) a.ch[1][(size_t) i] * a.ch[1][(size_t) i];
            }
            CHECK (finite, "built-in IR is finite stereo within 12 s");
            CHECK (std::fabs (e0 - 0.5) < 1e-3 && std::fabs (e1 - 0.5) < 1e-3, "built-in IR channel energy 0.5");
            CHECK (a.ch[0] == b.ch[0] && a.ch[1] == b.ch[1], "built-in IR is deterministic");
            CHECK (a.ch[0] != a.ch[1], "built-in IR sides differ (stereo)");
            if (rate == 48000.0) std::printf ("  IR %d: %.2f s\n", k, a.length() / rate);
        }
    auto ir = mmconv::builtinIr (2, kRate);
    const int full = ir.length();
    mmconv::trimIr (ir, 50);
    CHECK (std::abs (ir.length() - full / 2) <= 1, "decay trim 50 % keeps half");
    CHECK (std::fabs (ir.ch[0].back()) < 1e-9 && std::fabs (ir.ch[1].back()) < 1e-9, "decay trim fades to zero");
}

// CPU per stereo instance (printed for the report; not pass/fail, timing on a shared PC is noisy).
static void benchConvolver()
{
    std::printf ("convolution reverb cpu\n");
    struct Case { const char* name; int ch; double seconds; };
    for (const Case cs : { Case { "stereo 2 s", 2, 2.0 }, Case { "stereo 6 s", 2, 6.0 }, Case { "stereo 12 s", 2, 12.0 }, Case { "true stereo 12 s", 4, 12.0 } })
    {
        const int len = (int) (cs.seconds * kRate);
        std::vector<std::vector<float>> h;
        for (int c = 0; c < cs.ch; ++c) h.push_back (xorNoise (300 + (uint32_t) c, len, 0.01f));
        std::vector<const float*> ptr; for (auto& v : h) ptr.push_back (v.data());
        auto conv = mmconv::Convolver::build (ptr.data(), cs.ch, len, kRate);
        for (int block : { 64, 128, 512 })
        {
            const int seconds = 2, total = (int) kRate * seconds;
            Buf x; x.l = xorNoise (5, block, 0.3f); x.r = xorNoise (6, block, 0.3f);
            const Buf src = x;
            conv->reset();
            std::vector<double> times;
            times.reserve ((size_t) (total / block + 1));
            const auto t0 = std::chrono::steady_clock::now();
            for (int o = 0; o < total; o += block)
            {
                std::memcpy (x.l.data(), src.l.data(), sizeof (float) * (size_t) block);
                std::memcpy (x.r.data(), src.r.data(), sizeof (float) * (size_t) block);
                const auto b0 = std::chrono::steady_clock::now();
                conv->process (x.l.data(), x.r.data(), block);
                times.push_back (std::chrono::duration<double> (std::chrono::steady_clock::now() - b0).count());
            }
            const double sec = std::chrono::duration<double> (std::chrono::steady_clock::now() - t0).count();
            std::sort (times.begin(), times.end());
            const double p999 = times[(size_t) ((double) (times.size() - 1) * 0.999)], period = block / kRate;
            std::printf ("  cpu %s 48000 Hz %d frames: %.3f %% of one core, block p99.9 %.1f %% / max %.1f %% of its period, %.1f MB\n", cs.name, block,
                         100.0 * sec / seconds, 100.0 * p999 / period, 100.0 * times.back() / period, conv->bytes() / 1048576.0);
        }
    }
}

#include "strip_fixtures.h"
#include "multiband_fixtures.h"

int main()
{
    testStripCore();
    testConvolver();
    testBuiltinIrs();
    benchConvolver();
    testConvEngine();
    testEq();
    testPass();
    testCompressor();
    testLimiter();
    testGate();
    testDelay();
    testReverb();
    testChain();
    testParametricEq();
    benchParametricEq();
    testDynamicsGolden();
    testKeyInput();
    testGateLookahead();
    testTruePeakLimiter();
    testLimiterOverload();
    testGainReduction();
    testDynamicsNoAlloc();
    benchDynamics();
    testDelayReverbGolden();
    testDelaySync();
    testReverbExtras();
    testModulation();
    testTempoEngine();
    benchTimeFx();
    testSaturation();
    testAmpCabinet();
    testCreativeFx();
    testOversample();
    testOversampleDynamics();
    testUtility();
    testSatUtilityEngine();
    testDeEsser();
    testMultiband();
    benchMultiband();
    benchSatUtility();
    if (gFailed == 0) std::printf ("ALL PASSED\n");
    else std::printf ("%d CHECK(S) FAILED\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}
