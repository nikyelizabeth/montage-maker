// DAW-MC1: multicore audio graph prototype test + benchmark (src/ParallelGraph.h, disabled in the service).
//   mm-mc-bench test            parallel (0..N workers, several block sizes) == serial push reference, bit for bit; no allocation
//   mm-mc-bench bench [secs]    heavy fixture (64 tracks x 5 built-in inserts, 6 buses, master chain), paced at 64/128/512 frames:
//                               render time per block, load vs period, simulated xruns (render > period), scaling 0..N workers.
// Plain C++17 + Win32 (no JUCE, no device). Results go to stdout as plain lines (TABLE ... / PASS / FAIL).
#include "../src/ParallelGraph.h"

#include <cstdio>
#include <cstdlib>
#include <new>
#include <string>

static std::atomic<bool> gCount { false };
static std::atomic<long> gAllocs { 0 };
void* operator new (std::size_t n)
{
    if (gCount.load (std::memory_order_relaxed)) gAllocs.fetch_add (1);
    if (void* p = std::malloc (n ? n : 1)) return p;
    throw std::bad_alloc();
}
void* operator new[] (std::size_t n) { return operator new (n); }
void operator delete (void* p) noexcept { std::free (p); }
void operator delete[] (void* p) noexcept { std::free (p); }
void operator delete (void* p, std::size_t) noexcept { std::free (p); }
void operator delete[] (void* p, std::size_t) noexcept { std::free (p); }

using namespace mmmc;
using mmdsp::FxType;

static int gFailed = 0;
static void check (bool ok, const std::string& what)
{
    std::printf ("%s %s\n", ok ? "PASS" : "FAIL", what.c_str());
    if (! ok) ++gFailed;
}

// 8 tracks, 2 groups, 1 aux return, a folder-like track with sends only, polarity, pans, folder gains. 3 levels.
static GraphSpec smallFixture()
{
    GraphSpec s;
    for (int i = 0; i < 8; ++i)
    {
        NodeSpec t;
        t.seed = (uint32_t) (i + 1);
        t.freq = 110.0f * (float) (i + 1);
        t.pan = -0.8f + 0.2f * (float) i;
        t.gain = 0.5f + 0.05f * (float) i;
        t.invert = i == 3;
        t.folderGain = i >= 6 ? 0.7f : 1.0f;
        t.outTo = i == 7 ? -2 : (i < 4 ? 8 : 9);
        t.inserts = { { FxType::Eq, 1.0f }, { FxType::Compressor, 0.8f } };
        if (i == 2) t.inserts.push_back ({ FxType::Delay, 0.5f });
        t.sends = { { 10, 0.3f, i % 2 == 0 } };
        s.nodes.push_back (t);
    }
    NodeSpec g1; g1.source = false; g1.outTo = 11; g1.inserts = { { FxType::LowPass, 1.0f } }; s.nodes.push_back (g1); // 8
    NodeSpec g2; g2.source = false; g2.outTo = -1; g2.pan = 0.3f; s.nodes.push_back (g2);                               // 9
    NodeSpec ax; ax.source = false; ax.outTo = -1; ax.inserts = { { FxType::Reverb, 1.0f } }; s.nodes.push_back (ax);   // 10
    NodeSpec sm; sm.source = false; sm.outTo = -1; sm.inserts = { { FxType::Compressor, 1.0f } }; s.nodes.push_back (sm); // 11
    s.master = { { FxType::Eq, 1.0f }, { FxType::Limiter, 1.0f } };
    return s;
}

// 64 tracks x (HighPass, EQ, Compressor, Gate, LowPass) (+ Delay on every 8th), 4 groups (EQ + Compressor), 2 reverb aux
// returns, 1 submix bus fed by groups 0 and 1, master EQ + Compressor + Limiter. Levels: tracks | groups + aux | submix.
static GraphSpec heavyFixture()
{
    GraphSpec s;
    for (int i = 0; i < 64; ++i)
    {
        NodeSpec t;
        t.seed = (uint32_t) (i + 11);
        t.freq = 55.0f + 13.0f * (float) i;
        t.pan = -0.9f + 1.8f * (float) i / 63.0f;
        t.gain = 0.25f;
        t.outTo = 64 + i % 4;
        t.inserts = { { FxType::HighPass, 1.0f }, { FxType::Eq, 1.0f }, { FxType::Compressor, 1.0f }, { FxType::Gate, 1.0f },
                      { FxType::LowPass, 1.0f } };
        if (i % 8 == 0) t.inserts.push_back ({ FxType::Delay, 0.3f });
        t.sends = { { 68, 0.15f, true }, { 69, 0.1f, false } };
        s.nodes.push_back (t);
    }
    for (int b = 0; b < 4; ++b)
    {
        NodeSpec g; g.source = false; g.outTo = b < 2 ? 70 : -1;
        g.inserts = { { FxType::Eq, 1.0f }, { FxType::Compressor, 1.0f } };
        s.nodes.push_back (g); // 64..67
    }
    for (int a = 0; a < 2; ++a)
    {
        NodeSpec ax; ax.source = false; ax.outTo = -1; ax.inserts = { { FxType::Reverb, 1.0f } };
        s.nodes.push_back (ax); // 68, 69
    }
    NodeSpec sm; sm.source = false; sm.outTo = -1; sm.inserts = { { FxType::Compressor, 1.0f } }; s.nodes.push_back (sm); // 70
    s.master = { { FxType::Eq, 1.0f }, { FxType::Compressor, 1.0f }, { FxType::Limiter, 1.0f } };
    return s;
}

struct Out { std::vector<float> l, r; };

static Out renderSerial (const GraphSpec& spec, int block, int frames)
{
    auto g = buildGraph (spec);
    SerialRenderer sr;
    Out o { std::vector<float> ((size_t) frames), std::vector<float> ((size_t) frames) };
    for (int f = 0; f < frames; f += block)
    {
        const int n = std::min (block, frames - f);
        sr.render (*g, o.l.data() + f, o.r.data() + f, n);
    }
    return o;
}

static uint64_t gLastWorkerNodes = 0; // nodes rendered by worker threads in the last renderParallel (proves real parallelism)

static Out renderParallel (const GraphSpec& spec, int workers, int block, int frames, long& allocs)
{
    auto g = buildGraph (spec);
    ParallelRenderer pr (workers);
    Out o { std::vector<float> ((size_t) frames), std::vector<float> ((size_t) frames) };
    gAllocs.store (0);
    gCount.store (true);
    for (int f = 0; f < frames; f += block)
    {
        const int n = std::min (block, frames - f);
        pr.render (*g, o.l.data() + f, o.r.data() + f, n);
    }
    gCount.store (false);
    allocs = gAllocs.load();
    gLastWorkerNodes = pr.stats.nodesByWorkers.load();
    return o;
}

static bool identical (const Out& a, const Out& b)
{
    return a.l.size() == b.l.size() && std::memcmp (a.l.data(), b.l.data(), a.l.size() * sizeof (float)) == 0
        && std::memcmp (a.r.data(), b.r.data(), a.r.size() * sizeof (float)) == 0;
}

static double peak (const Out& o)
{
    double p = 0;
    for (size_t i = 0; i < o.l.size(); ++i) p = std::max (p, (double) std::max (std::fabs (o.l[i]), std::fabs (o.r[i])));
    return p;
}

static int runTest()
{
    const int hw = (int) std::max (1u, std::thread::hardware_concurrency());
    std::printf ("hardware_concurrency %d\n", hw);
    check (! kEnabledInService, "prototype flag is off for the service (kEnabledInService == false)");
    check (buildGraph ([] { GraphSpec s; NodeSpec a; a.outTo = 0; s.nodes.push_back (a); return s; }()) == nullptr,
           "a self/backward edge is refused at build time");
    const int frames = 48000; // 1 s
    const int counts[] = { 0, 1, 2, 3, std::max (1, hw - 1) };
    const int blocks[] = { 64, 128, 333, 512 };
    struct Fixture { const char* name; GraphSpec spec; };
    Fixture fixtures[] = { { "small", smallFixture() }, { "heavy64", heavyFixture() } };
    for (auto& fx : fixtures)
    {
        const auto g = buildGraph (fx.spec);
        std::printf ("fixture %s: %d nodes, %d levels\n", fx.name, (int) g->nodes.size(), g->levels());
        for (int block : blocks)
        {
            const Out ref = renderSerial (fx.spec, block, frames);
            check (peak (ref) > 0.01, std::string (fx.name) + " block " + std::to_string (block) + ": reference is not silent");
            for (int w : counts)
            {
                long allocs = -1;
                const Out par = renderParallel (fx.spec, w, block, frames, allocs);
                check (identical (ref, par), std::string (fx.name) + " block " + std::to_string (block) + " workers " + std::to_string (w)
                                                 + ": parallel == serial bit for bit");
                check (allocs == 0, std::string (fx.name) + " block " + std::to_string (block) + " workers " + std::to_string (w)
                                        + ": no allocation during render (" + std::to_string (allocs) + ")");
                if (w == 0) check (gLastWorkerNodes == 0, std::string (fx.name) + " block " + std::to_string (block) + " workers 0: single thread");
                else if (w >= 2) check (gLastWorkerNodes > 0, std::string (fx.name) + " block " + std::to_string (block) + " workers "
                                                               + std::to_string (w) + ": worker threads rendered " + std::to_string (gLastWorkerNodes) + " nodes");
            }
        }
    }
    // Repeatability under contention: the same parallel run twice with all workers gives the same bits.
    {
        long a1 = 0, a2 = 0;
        const Out p1 = renderParallel (heavyFixture(), std::max (1, hw - 1), 64, frames, a1);
        const Out p2 = renderParallel (heavyFixture(), std::max (1, hw - 1), 64, frames, a2);
        check (identical (p1, p2), "heavy64 block 64: two runs with all workers are identical");
    }
    std::printf (gFailed == 0 ? "ALL PASS\n" : "FAILED %d\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}

struct Row { int block, workers; double avgUs, p99Us, maxUs, periodUs, joinUs; long xruns, blocksRun; double audioShare; };

static Row measure (const GraphSpec& spec, int workers, int block, double seconds)
{
    auto g = buildGraph (spec);
    ParallelRenderer pr (workers);
    std::vector<float> l ((size_t) block), r ((size_t) block);
    const double rate = spec.rate;
    const auto period = std::chrono::nanoseconds ((long long) (1e9 * block / rate));
    const long total = (long) (seconds * rate / block);
    std::vector<double> us;
    us.reserve ((size_t) total);
    for (int i = 0; i < 50; ++i) pr.render (*g, l.data(), r.data(), block); // warm-up (caches, worker wake path)
    const uint64_t join0 = pr.stats.joinWaitNs.load();
    const uint64_t byAudio0 = pr.stats.nodesByAudioThread.load(), byWorkers0 = pr.stats.nodesByWorkers.load();
    auto arrive = std::chrono::steady_clock::now() + period;
    long xruns = 0;
    for (long b = 0; b < total; ++b)
    {
        // Pacer: a "device callback" arrives every period. Sleep until ~1.2 ms before it, then spin to the arrival time; the block
        // must be rendered within one period (else a simulated xrun). Workers sleep between blocks, so their wake-up is measured.
        const auto wake = arrive - std::chrono::microseconds (1200);
        if (std::chrono::steady_clock::now() < wake) std::this_thread::sleep_until (wake);
        while (std::chrono::steady_clock::now() < arrive) cpuRelax();
        const auto t0 = std::chrono::steady_clock::now();
        pr.render (*g, l.data(), r.data(), block);
        const double d = (double) std::chrono::duration_cast<std::chrono::nanoseconds> (std::chrono::steady_clock::now() - t0).count() / 1000.0;
        us.push_back (d);
        if (d * 1000.0 > (double) period.count()) ++xruns;
        arrive += period;
        const auto now = std::chrono::steady_clock::now();
        if (now > arrive) arrive = now; // resync after a miss
    }
    std::vector<double> sorted = us;
    std::sort (sorted.begin(), sorted.end());
    double sum = 0; for (double v : us) sum += v;
    Row row;
    row.block = block; row.workers = workers;
    row.avgUs = sum / (double) us.size();
    row.p99Us = sorted[(size_t) ((double) sorted.size() * 0.99)];
    row.maxUs = sorted.back();
    row.periodUs = (double) period.count() / 1000.0;
    row.joinUs = (double) (pr.stats.joinWaitNs.load() - join0) / 1000.0 / (double) total;
    row.xruns = xruns; row.blocksRun = total;
    const double byAudio = (double) (pr.stats.nodesByAudioThread.load() - byAudio0), byWorkers = (double) (pr.stats.nodesByWorkers.load() - byWorkers0);
    row.audioShare = byAudio + byWorkers > 0 ? byAudio / (byAudio + byWorkers) : 1.0;
    return row;
}

static int runBench (double seconds)
{
    mmrt::ScopedTimerResolution timer;
    mmrt::ScopedRtThread rt;
    const int hw = (int) std::max (1u, std::thread::hardware_concurrency());
    std::printf ("hardware_concurrency %d, bench thread priority: %s, seconds per row %.1f\n", hw, mmrt::rtPriorityName (rt.priority()), seconds);
    const GraphSpec spec = heavyFixture();
    std::printf ("TABLE block workers avg_us p99_us max_us period_us load_avg_pct load_p99_pct headroom_pct xruns blocks speedup_avg join_wait_us audio_thread_share\n");
    const int candidates[] = { 0, 1, 2, 3, 4, 5, 7, 9, 11, 15 };
    for (int block : { 64, 128, 512 })
    {
        double base = 0;
        for (int w : candidates)
        {
            if (w > hw - 1 && w != 0) continue;
            const Row r = measure (spec, w, block, seconds);
            if (w == 0) base = r.avgUs;
            std::printf ("TABLE %d %d %.1f %.1f %.1f %.1f %.1f %.1f %.1f %ld %ld %.2f %.1f %.2f\n", r.block, r.workers, r.avgUs, r.p99Us, r.maxUs,
                         r.periodUs, 100.0 * r.avgUs / r.periodUs, 100.0 * r.p99Us / r.periodUs, 100.0 - 100.0 * r.avgUs / r.periodUs,
                         r.xruns, r.blocksRun, base / r.avgUs, r.joinUs, r.audioShare);
            std::fflush (stdout);
        }
    }
    return 0;
}

int main (int argc, char** argv)
{
    const std::string mode = argc > 1 ? argv[1] : "test";
    if (mode == "bench") return runBench (argc > 2 ? std::atof (argv[2]) : 3.0);
    return runTest();
}
