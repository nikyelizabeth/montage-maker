// Mastering scopes (src/MeterScopes.h): correlation, balance, RMS / mid-side, VU ballistics, 1/3-octave spectrum,
// goniometer, peaks. No JUCE, no device.
//   mm-meter-scopes-test.exe   runs every case, exit code 0 = all passed
// Fixtures are synthesised sines with closed-form expected values; every case prints got / expected / error for the report.
#include "../src/MeterScopes.h"

#include <atomic>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <new>

static thread_local bool gGuard = false;
static std::atomic<long> gAllocs { 0 };

void* operator new (std::size_t n)
{
    if (gGuard) gAllocs.fetch_add (1);
    if (void* p = std::malloc (n ? n : 1)) return p;
    throw std::bad_alloc();
}
void operator delete (void* p) noexcept { std::free (p); }
void operator delete (void* p, std::size_t) noexcept { std::free (p); }

static int gFailed = 0;
#define CHECK(cond, msg) do { if (! (cond)) { std::printf ("  FAIL: %s (%s:%d)\n", msg, __FILE__, __LINE__); ++gFailed; } } while (0)

static const double kPi = 3.14159265358979323846;

static void expect (const char* name, const char* what, double got, double expected, double tol)
{
    const double err = got - expected;
    const bool ok = std::isfinite (got) && std::fabs (err) <= tol;
    std::printf ("  %-36s %-14s got %9.3f expected %9.3f error %+7.3f (tolerance +/-%.3f) %s\n", name, what, got, expected, err, tol, ok ? "ok" : "FAIL");
    if (! ok) ++gFailed;
}
static void expectBelow (const char* name, const char* what, double got, double limit)
{
    const bool ok = ! (got > limit); // -inf passes
    std::printf ("  %-36s %-14s got %9.3f limit   <= %9.3f %s\n", name, what, got, limit, ok ? "ok" : "FAIL");
    if (! ok) ++gFailed;
}
static void expectNegInf (const char* name, const char* what, double got)
{
    const bool ok = std::isinf (got) && got < 0;
    std::printf ("  %-36s %-14s got %9.3f expected      -inf %s\n", name, what, got, ok ? "ok" : "FAIL");
    if (! ok) ++gFailed;
}
static void expectNaN (const char* name, const char* what, double got)
{
    const bool ok = std::isnan (got);
    std::printf ("  %-36s %-14s got %9.3f expected   (none) %s\n", name, what, got, ok ? "ok" : "FAIL");
    if (! ok) ++gFailed;
}

// L = aL sin(wt), R = aR sin(wt + phaseR); dB values are peak amplitudes (dBFS).
static std::vector<float> stereoSine (double fs, double hz, double seconds, double dbL, double dbR, double phaseR)
{
    const double aL = dbL <= -200 ? 0.0 : std::pow (10.0, dbL / 20.0), aR = dbR <= -200 ? 0.0 : std::pow (10.0, dbR / 20.0);
    const int64_t frames = (int64_t) std::llround (seconds * fs);
    std::vector<float> out ((size_t) (2 * frames));
    for (int64_t i = 0; i < frames; ++i)
    {
        const double ph = 2.0 * kPi * hz * (double) i / fs;
        out[(size_t) (2 * i)] = (float) (aL * std::sin (ph));
        out[(size_t) (2 * i + 1)] = (float) (aR * std::sin (ph + phaseR));
    }
    return out;
}

// Irregular pieces, as the tap drain delivers them.
static void feed (mmscope::Scopes& s, const std::vector<float>& lr, int64_t fromFrame = 0, int64_t toFrame = -1)
{
    const int64_t frames = toFrame < 0 ? (int64_t) (lr.size() / 2) : toFrame;
    static const int pieces[] = { 480, 1, 4096, 333, 8192, 64 };
    int64_t off = fromFrame;
    int k = 0;
    while (off < frames)
    {
        const int n = (int) std::min<int64_t> (pieces[k++ % 6], frames - off);
        s.process (lr.data() + 2 * off, n);
        off += n;
    }
}

static int bandOf (double hz)
{
    int best = 0;
    for (int b = 1; b < mmscope::kBands; ++b)
        if (std::fabs (std::log (mmscope::bandCentre (b) / hz)) < std::fabs (std::log (mmscope::bandCentre (best) / hz))) best = b;
    return best;
}

static const double kSineRms20 = -20.0 - 3.0103; // RMS of a -20 dBFS-peak sine

static void testInPhase()
{
    std::printf ("in-phase 1 kHz sine, -20 dBFS peak both, 48 kHz, 3 s\n");
    mmscope::Scopes s; s.prepare (48000.0);
    feed (s, stereoSine (48000.0, 1000.0, 3.0, -20, -20, 0.0));
    const auto r = s.read();
    expect ("in-phase", "rmsL dBFS", r.rmsL, kSineRms20, 0.05);
    expect ("in-phase", "rmsR dBFS", r.rmsR, kSineRms20, 0.05);
    expect ("in-phase", "mid dBFS", r.mid, kSineRms20, 0.05);
    expectBelow ("in-phase", "side dBFS", r.side, -120.0);
    expect ("in-phase", "vuL dBFS", r.vuL, kSineRms20, 0.1);
    expect ("in-phase", "correlation", r.correlation, 1.0, 0.01);
    expect ("in-phase", "balance", r.balance, 0.0, 0.01);
    const int b = bandOf (1000.0);
    expect ("in-phase", "band 1 kHz dB", r.bands[(size_t) b], kSineRms20, 0.5);
    expectBelow ("in-phase", "band 800 Hz dB", r.bands[(size_t) (b - 1)], kSineRms20 - 60.0);
    expectBelow ("in-phase", "band 1.25 kHz dB", r.bands[(size_t) (b + 1)], kSineRms20 - 60.0);
    const auto p = s.takePeaks();
    expect ("in-phase", "peakL dBFS", 20.0 * std::log10 (p[0]), -20.0, 0.01);
    const auto p2 = s.takePeaks();
    CHECK (p2[0] == 0.0 && p2[1] == 0.0, "takePeaks starts a new interval");
    double maxSide = 0.0, maxMid = 0.0;
    s.forEachGonioPoint ([&] (float side, float mid) { maxSide = std::max (maxSide, (double) std::fabs (side)); maxMid = std::max (maxMid, (double) std::fabs (mid)); });
    expectBelow ("in-phase", "gonio |side|", maxSide, 1e-6);
    expect ("in-phase", "gonio max |mid|", maxMid, 0.1, 0.002);
}

static void testInverted()
{
    std::printf ("polarity-inverted R\n");
    mmscope::Scopes s; s.prepare (48000.0);
    feed (s, stereoSine (48000.0, 1000.0, 3.0, -20, -20, kPi));
    const auto r = s.read();
    expect ("inverted", "correlation", r.correlation, -1.0, 0.01);
    expect ("inverted", "correlationMin", r.correlationMin, -1.0, 0.01);
    expectBelow ("inverted", "mid dBFS", r.mid, -120.0);
    expect ("inverted", "side dBFS", r.side, kSineRms20, 0.05);
    expect ("inverted", "band 1 kHz dB", r.bands[(size_t) bandOf (1000.0)], kSineRms20, 0.5); // L/R power, no cancellation
}

static void testQuadrature()
{
    std::printf ("R 90 degrees ahead\n");
    mmscope::Scopes s; s.prepare (48000.0);
    feed (s, stereoSine (48000.0, 1000.0, 3.0, -20, -20, kPi / 2));
    const auto r = s.read();
    expect ("quadrature", "correlation", r.correlation, 0.0, 0.02);
    expect ("quadrature", "mid dBFS", r.mid, kSineRms20 - 3.0103, 0.05);
    expect ("quadrature", "side dBFS", r.side, kSineRms20 - 3.0103, 0.05);
}

static void testBalance()
{
    std::printf ("balance\n");
    {
        mmscope::Scopes s; s.prepare (48000.0);
        feed (s, stereoSine (48000.0, 1000.0, 2.0, -20, -400, 0.0));
        const auto r = s.read();
        expect ("left only", "balance", r.balance, -1.0, 0.001);
        expectNaN ("left only", "correlation", r.correlation);
        expectBelow ("left only", "rmsR dBFS", r.rmsR, -200.0);
    }
    {
        mmscope::Scopes s; s.prepare (48000.0);
        feed (s, stereoSine (48000.0, 1000.0, 2.0, -20, -26.0206, 0.0)); // R at half amplitude
        const auto r = s.read();
        expect ("R -6.02 dB", "balance", r.balance, -0.6, 0.01);
        expect ("R -6.02 dB", "correlation", r.correlation, 1.0, 0.01);
    }
}

static void testVuBallistics()
{
    std::printf ("VU ballistics (sine switched on at t = 0)\n");
    const double fs = 48000.0;
    const auto sig = stereoSine (fs, 1000.0, 2.0, -20, -20, 0.0);
    mmscope::Scopes s; s.prepare (fs);
    feed (s, sig, 0, (int64_t) (0.1 * fs));
    const double at100 = s.read().vuL;
    feed (s, sig, (int64_t) (0.1 * fs), (int64_t) (0.3 * fs));
    const double at300 = s.read().vuL;
    feed (s, sig, (int64_t) (0.3 * fs));
    const double fin = s.read().vuL;
    // single pole, 99 % (-0.087 dB) of the steady value at 300 ms; 78.5 % (-2.10 dB) at 100 ms
    expect ("VU", "300 ms - final", at300 - fin, -0.087, 0.1);
    expect ("VU", "100 ms - final", at100 - fin, -2.10, 0.2);
}

static void testRates()
{
    std::printf ("sample rates\n");
    for (double fs : { 44100.0, 96000.0, 192000.0 })
    {
        mmscope::Scopes s; s.prepare (fs);
        feed (s, stereoSine (fs, 1000.0, 3.0, -20, -20, 0.0));
        const auto r = s.read();
        char name[64];
        std::snprintf (name, sizeof name, "1 kHz @ %.1f kHz", fs / 1000.0);
        expect (name, "rmsL dBFS", r.rmsL, kSineRms20, 0.05);
        expect (name, "band 1 kHz dB", r.bands[(size_t) bandOf (1000.0)], kSineRms20, 0.5);
        expect (name, "correlation", r.correlation, 1.0, 0.01);
    }
    {
        mmscope::Scopes s; s.prepare (48000.0);
        feed (s, stereoSine (48000.0, 50.0, 4.0, -20, -20, 0.0));
        expect ("50 Hz @ 48 kHz", "band 50 Hz dB", s.read().bands[(size_t) bandOf (50.0)], kSineRms20, 0.5);
        mmscope::Scopes t; t.prepare (48000.0);
        feed (t, stereoSine (48000.0, 10000.0, 3.0, -20, -20, 0.0));
        expect ("10 kHz @ 48 kHz", "band 10 kHz dB", t.read().bands[(size_t) bandOf (10000.0)], kSineRms20, 0.5);
    }
    {
        mmscope::Scopes s; s.prepare (32000.0); // 20 kHz band lies above Nyquist (16 kHz)
        feed (s, stereoSine (32000.0, 1000.0, 1.0, -20, -20, 0.0));
        expectNegInf ("20 kHz band @ 32 kHz", "band dB", s.read().bands[(size_t) (mmscope::kBands - 1)]);
    }
}

static void testSilenceAndReset()
{
    std::printf ("silence / reset\n");
    mmscope::Scopes s; s.prepare (48000.0);
    const std::vector<float> zeros (2 * 48000, 0.0f);
    feed (s, zeros);
    auto r = s.read();
    expectNaN ("silence", "correlation", r.correlation);
    expectNaN ("silence", "balance", r.balance);
    expectNegInf ("silence", "rmsL dBFS", r.rmsL);
    feed (s, stereoSine (48000.0, 1000.0, 1.0, -20, -20, 0.0));
    s.reset();
    r = s.read();
    CHECK (r.frames == 0, "reset clears frames");
    CHECK (std::isnan (r.correlation) && std::isnan (r.correlationMin), "reset clears correlation");
    CHECK (! std::isfinite (r.rmsL), "reset clears RMS");
}

static void testNoAllocation()
{
    std::printf ("no allocation after prepare()\n");
    mmscope::Scopes s; s.prepare (48000.0);
    const auto sig = stereoSine (48000.0, 440.0, 2.0, -6, -12, 0.3);
    gAllocs = 0;
    gGuard = true;
    feed (s, sig);
    const auto r = s.read();
    const auto p = s.takePeaks();
    double sum = 0.0;
    s.forEachGonioPoint ([&] (float a, float b) { sum += a + b; });
    gGuard = false;
    std::printf ("  allocations during process/read/takePeaks/gonio: %ld (frames %llu, peak %.3f, gonio sum %.3f)\n", gAllocs.load(), (unsigned long long) r.frames, p[0], sum);
    CHECK (gAllocs.load() == 0, "process/read allocate nothing");
}

// Control-thread cost (informational, no pass/fail bound: machine dependent).
static void reportCost()
{
    const double fs = 48000.0;
    const auto sig = stereoSine (fs, 997.0, 60.0, -10, -14, 0.7);
    mmscope::Scopes s; s.prepare (fs);
    const auto t0 = std::chrono::steady_clock::now();
    for (int64_t off = 0; off < (int64_t) (sig.size() / 2); off += 8192)
        s.process (sig.data() + 2 * off, (int) std::min<int64_t> (8192, (int64_t) (sig.size() / 2) - off));
    const double secs = std::chrono::duration<double> (std::chrono::steady_clock::now() - t0).count();
    std::printf ("cost: 60 s of 48 kHz stereo analysed in %.3f s (%.2f %% of one core in real time)\n", secs, 100.0 * secs / 60.0);
}

int main()
{
    std::setvbuf (stdout, nullptr, _IONBF, 0);
    testInPhase();
    testInverted();
    testQuadrature();
    testBalance();
    testVuBallistics();
    testRates();
    testSilenceAndReset();
    testNoAllocation();
    reportCost();
    std::printf ("%s (%d failure%s)\n", gFailed == 0 ? "ALL PASSED" : "FAILED", gFailed, gFailed == 1 ? "" : "s");
    return gFailed == 0 ? 0 : 1;
}
