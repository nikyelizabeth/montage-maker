// Headless tests for the built-in processors (src/Dsp.h, task DAW-C8). No JUCE, no device.
//   mm-dsp-test.exe   runs every test, exit code 0 = all passed
// Fixtures are deterministic (sines, impulses, a fixed xorshift noise). Tolerances are stated at each check.
// A counting global operator new proves that render() with insert chains active allocates nothing.
#include "../src/RtEngine.h"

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
    std::printf ("  output hash %016llx, peak %.4f\n", (unsigned long long) a.first, a.second);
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
    if (gFailed == 0) std::printf ("ALL PASSED\n");
    else std::printf ("%d CHECK(S) FAILED\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}
