// Headless tests for the built-in processors (src/Dsp.h, task DAW-C8). No JUCE, no device.
//   mm-dsp-test.exe   runs every test, exit code 0 = all passed
// Fixtures are deterministic (sines, impulses, a fixed xorshift noise). Tolerances are stated at each check.
// A counting global operator new proves that render() with insert chains active allocates nothing.
#include "../src/RtEngine.h"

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

int main()
{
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
    if (gFailed == 0) std::printf ("ALL PASSED\n");
    else std::printf ("%d CHECK(S) FAILED\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}
