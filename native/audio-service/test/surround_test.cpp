// Surround panner kernel (src/SurroundPanner.h). No JUCE, no device.
//   mm-surround-test.exe   runs every case, exit code 0 = all passed
// Parity: the matrices of test/fixtures/surround-pan-matrix.txt (written from the TS reference surroundPanMatrix by
// test/surroundPanFixture.test.ts) are reproduced within 1e-6. Also: the ramp, multi-term segments, sanitising, no allocation.
#include "../src/SurroundPanner.h"

#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <new>
#include <vector>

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

using namespace mmsurround;

static Format formatOf (const char* s)
{
    if (std::strcmp (s, "lcr") == 0) return Format::LCR;
    if (std::strcmp (s, "5.1") == 0) return Format::S51;
    if (std::strcmp (s, "7.1") == 0) return Format::S71;
    if (std::strcmp (s, "7.1.4") == 0) return Format::S714;
    return Format::Stereo;
}

static void testFixtureParity()
{
    std::printf ("fixture parity\n");
    FILE* f = std::fopen (MM_FIXTURES_DIR "/surround-pan-matrix.txt", "r");
    CHECK (f != nullptr, "fixture file opens");
    if (f == nullptr) return;
    int rows = 0;
    double worst = 0.0;
    char line[2048];
    while (std::fgets (line, sizeof (line), f) != nullptr)
    {
        if (line[0] == '#' || line[0] == '\n' || line[0] == '\r') continue;
        char fmt[16] = {};
        int sc = 0, dests = 0, used = 0;
        Pan p;
        if (std::sscanf (line, "%15s %d %lf %lf %lf %lf %lf %d%n", fmt, &sc, &p.azimuth, &p.elevation, &p.spread, &p.width, &p.lfe, &dests, &used) != 8)
        {
            CHECK (false, "fixture row parses");
            continue;
        }
        double want[kMaxGains] {};
        const char* cur = line + used;
        bool ok = true;
        for (int i = 0; i < dests * sc; ++i)
        {
            int k = 0;
            if (std::sscanf (cur, "%lf%n", &want[i], &k) != 1) { ok = false; break; }
            cur += k;
        }
        CHECK (ok, "fixture gains parse");
        double got[kMaxGains];
        const int n = computeMatrix (formatOf (fmt), p, sc, got);
        CHECK (n == dests, "dest count matches");
        for (int i = 0; i < dests * sc; ++i)
        {
            const double e = std::fabs (got[i] - want[i]);
            if (e > worst) worst = e;
            if (e > 1.0e-6) { std::printf ("  row %d gain %d: got %.10f want %.10f\n", rows, i, got[i], want[i]); CHECK (false, "gain within 1e-6"); }
        }
        ++rows;
    }
    std::fclose (f);
    std::printf ("  rows %d, worst error %.3g\n", rows, worst);
    CHECK (rows == 24, "24 fixture rows");
}

static void testStereoAndBadInput()
{
    std::printf ("stereo, bad source count, sanitising\n");
    double g[kMaxGains];
    Pan p;
    CHECK (computeMatrix (Format::Stereo, p, 2, g) == 0, "stereo master: no matrix");
    CHECK (computeMatrix (Format::S51, p, 3, g) == 0, "three sources refused");
    Pan bad;
    bad.azimuth = std::nan (""); bad.elevation = 1.0e9; bad.spread = -5; bad.width = INFINITY; bad.lfe = std::nan ("");
    const int n = computeMatrix (Format::S714, bad, 2, g);
    CHECK (n == 12, "7.1.4 has 12 channels");
    bool finite = true;
    for (int i = 0; i < kMaxGains; ++i) finite = finite && std::isfinite (g[i]);
    CHECK (finite, "non-finite settings give finite gains");
    Pan s = sanitize (bad);
    CHECK (s.azimuth == 0.0 && s.elevation == 90.0 && s.spread == 0.0 && s.width == 60.0 && s.lfe == 0.0, "sanitize: NaN -> default, out of range -> clamped");
    CHECK (fromNorm (0, 0.5) == 0.0 && fromNorm (0, 1.0) == 180.0 && fromNorm (3, 0.25) == 45.0, "fromNorm maps lane values");
    CHECK (fromNorm (1, std::nan ("")) == 0.0 && fromNorm (2, 7.0) == 1.0, "fromNorm: NaN reads 0, clamps");
}

static void testOnSpeaker()
{
    std::printf ("5.1 mono source at azimuth 30 plays from L only\n");
    double g[kMaxGains];
    Pan p; p.azimuth = 30.0;
    computeMatrix (Format::S51, p, 1, g);
    CHECK (std::fabs (g[0] - 1.0) < 1.0e-12, "L = 1");
    for (int i = 1; i < 6; ++i) CHECK (std::fabs (g[i]) < 1.0e-12, "other channels silent");
}

static void testRamp()
{
    std::printf ("ramp: linear per segment, same gains for every term, snap\n");
    constexpr int n = 64;
    std::vector<float> one (n, 1.0f), zero (n, 0.0f);
    std::vector<double> acc[kMaxCh];
    double* rows[kMaxCh];
    for (int c = 0; c < kMaxCh; ++c) { acc[c].assign (n, 0.0); rows[c] = acc[c].data(); }

    double a[kMaxGains], b[kMaxGains];
    Pan pa; pa.azimuth = 30.0;   // L
    Pan pb; pb.azimuth = -30.0;  // R
    computeMatrix (Format::S51, pa, 1, a);
    computeMatrix (Format::S51, pb, 1, b);

    Ramp r;
    gGuard = true;
    r.begin (a, 6, 1); // first use snaps
    r.addTerm (one.data(), nullptr, rows, n);
    r.end();
    gGuard = false;
    CHECK (std::fabs (acc[0][0] - 1.0) < 1.0e-9 && std::fabs (acc[0][n - 1] - 1.0) < 1.0e-9, "first segment snaps (no ramp from silence)");

    for (int c = 0; c < kMaxCh; ++c) std::fill (acc[c].begin(), acc[c].end(), 0.0);
    gGuard = true;
    r.begin (b, 6, 1);
    r.addTerm (one.data(), nullptr, rows, n);
    r.addTerm (one.data(), nullptr, rows, n); // a second term of the same track (kind 3): the ramp does not advance twice
    r.end();
    gGuard = false;
    CHECK (std::fabs (acc[0][0] - 2.0 * (1.0 - 1.0 / n)) < 1.0e-6, "L starts just below 1 per term");
    CHECK (std::fabs (acc[0][n - 1]) < 1.0e-9 && std::fabs (acc[1][n - 1] - 2.0) < 1.0e-6, "last frame reaches the target exactly");
    CHECK (std::fabs (acc[0][n / 2 - 1] - 1.0) < 1.0e-6, "midpoint is half way (linear)");
    for (int c = 0; c < kMaxCh; ++c) std::fill (acc[c].begin(), acc[c].end(), 0.0);
    r.begin (b, 6, 1);
    r.addTerm (one.data(), nullptr, rows, n);
    r.end();
    CHECK (std::fabs (acc[1][0] - 1.0) < 1.0e-9 && std::fabs (acc[0][0]) < 1.0e-12, "steady segment: constant target gains");

    // a format change snaps (a ramp across formats is meaningless)
    double c71[kMaxGains];
    computeMatrix (Format::S71, pa, 1, c71);
    r.begin (c71, 8, 1);
    CHECK (r.destCount == 8 && r.from[0] == r.to[0], "format change snaps");
    // a stereo source: inR feeds the second column only
    double st[kMaxGains];
    Pan ps; ps.width = 60.0; // L input at +30 (L), R input at -30 (R)
    computeMatrix (Format::S51, ps, 2, st);
    Ramp rs;
    for (int c = 0; c < kMaxCh; ++c) std::fill (acc[c].begin(), acc[c].end(), 0.0);
    rs.begin (st, 6, 2);
    rs.addTerm (one.data(), zero.data(), rows, n);
    rs.end();
    CHECK (std::fabs (acc[0][5] - 1.0) < 1.0e-9 && std::fabs (acc[1][5]) < 1.0e-12, "stereo: left input to L only");
    CHECK (gAllocs.load() == 0, "no allocation in begin/addTerm/end");
}

int main()
{
    std::setvbuf (stdout, nullptr, _IONBF, 0);
    testFixtureParity();
    testStereoAndBadInput();
    testOnSpeaker();
    testRamp();
    std::printf (gFailed == 0 ? "surround: all passed\n" : "surround: %d FAILED\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}
