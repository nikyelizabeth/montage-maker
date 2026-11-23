// Headless tests for the real-time core (src/RtEngine.h). No JUCE, no device: a fixed clock (we call render() ourselves).
//   mm-rt-test.exe            runs every test, exit code 0 = all passed
//   mm-rt-test.exe soak <s>   paced run of <s> seconds at 4 buffer sizes; prints xrun (deadline miss) and CPU numbers
// A global operator new counts allocations made while a "real-time" guard is active: render() must make none.
#include "../src/OfflineRender.h"
#include "../src/Loudness.h"
#include "../src/RtEngine.h"
#include "../src/RtThread.h"

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <functional>
#include <map>
#include <new>
#include <thread>

#ifdef _WIN32
 #define NOMINMAX
 #define PSAPI_VERSION 2
 #include <windows.h>
 #include <psapi.h>
 #pragma comment(lib, "winmm.lib")
#endif
#include "../src/GraphWorkers.h"
#include <limits>

// QB-music-pro-readiness-2: process working set in MB (0 when unavailable), sampled by the long soak.
static double workingSetMb ()
{
#ifdef _WIN32
    PROCESS_MEMORY_COUNTERS pmc {};
    if (K32GetProcessMemoryInfo (GetCurrentProcess(), &pmc, sizeof pmc)) return (double) pmc.WorkingSetSize / (1024.0 * 1024.0);
#endif
    return 0.0;
}

static thread_local bool gRtGuard = false;
static std::atomic<long> gAllocs { 0 };
// DAW-MC2: while set, allocations on any thread other than the test's main thread count too (graph workers).
static std::atomic<bool> gWorkerGuard { false };
static std::thread::id gMainThread;

void* operator new (std::size_t n)
{
    if (gRtGuard || (gWorkerGuard.load (std::memory_order_relaxed) && std::this_thread::get_id() != gMainThread)) gAllocs.fetch_add (1);
    if (void* p = std::malloc (n ? n : 1)) return p;
    throw std::bad_alloc();
}
void operator delete (void* p) noexcept { std::free (p); }
void operator delete (void* p, std::size_t) noexcept { std::free (p); }

struct RtGuard
{
    RtGuard() { gRtGuard = true; }
    ~RtGuard() { gRtGuard = false; }
};

static int gFailed = 0;
// Wall-clock budgets (worst join, perf overhead, denormal tail CPU) only FAIL with MM_RT_TIMING=1 (quiet PC / soak, like
// MM_VAULT_BENCH). Always on: bit-identical output at 0/1/2/3/7 workers and no allocation on any thread.
static bool timingStrict()
{
    const char* v = std::getenv ("MM_RT_TIMING");
    return v != nullptr && v[0] == '1';
}

#define CHECK(cond, msg) do { if (! (cond)) { std::printf ("  FAIL: %s (%s:%d)\n", msg, __FILE__, __LINE__); ++gFailed; } } while (0)

using namespace mmrt;

static Clip sine (int64_t start, int64_t len, float f, float a) { Clip c; c.start = start; c.length = len; c.source = Source::Sine; c.freq = f; c.amp = a; return c; }
static Clip click (int64_t start, float a) { Clip c; c.start = start; c.length = 1; c.source = Source::Click; c.amp = a; return c; }
static Clip dc (int64_t start, int64_t len, float a) { Clip c; c.start = start; c.length = len; c.source = Source::Dc; c.amp = a; return c; }
static TrackSpec track (const char* id, float g, float p, std::vector<Clip> clips, bool mute = false, bool solo = false)
{
    TrackSpec t; t.id = id; t.gain = g; t.pan = p; t.mute = mute; t.solo = solo; t.clips = std::move (clips); return t;
}

struct Out { std::vector<float> l, r; };

// Renders `frames` in callbacks of `block`; `inject(frameIndex)` runs before the callback that starts at that frame.
template <class F>
static Out renderAll (Engine& e, int frames, int block, F inject, bool guard = true)
{
    Out o;
    o.l.resize ((size_t) frames);
    o.r.resize ((size_t) frames);
    for (int f = 0; f < frames; f += block)
    {
        inject (f);
        const int n = std::min (block, frames - f);
        if (guard) { RtGuard g; e.render (o.l.data() + f, o.r.data() + f, n); }
        else e.render (o.l.data() + f, o.r.data() + f, n);
    }
    return o;
}
static Out renderAll (Engine& e, int frames, int block) { return renderAll (e, frames, block, [] (int) {}); }

static bool same (const Out& a, const Out& b)
{
    return a.l.size() == b.l.size() && std::memcmp (a.l.data(), b.l.data(), a.l.size() * 4) == 0 && std::memcmp (a.r.data(), b.r.data(), a.r.size() * 4) == 0;
}

static const int kSizes[] = { 64, 256, 512, 1024, 4096 };

static GraphSpec fixtureGraph()
{
    GraphSpec g;
    g.master = 0.9f;
    g.tracks.push_back (track ("a", 0.8f, -0.5f, { sine (0, 20000, 440.0f, 0.5f), sine (30000, 20000, 660.0f, 0.4f) }));
    g.tracks.push_back (track ("b", 1.0f, 0.25f, { sine (1000, 40000, 220.0f, 0.3f), dc (5000, 3000, 0.1f) }));
    g.tracks.push_back (track ("c", 0.5f, 0.0f, { click (777, 0.9f), click (12345, 0.7f) }, true)); // muted
    g.tracks.push_back (track ("d", 1.0f, 1.0f, { sine (0, 60000, 1000.0f, 0.2f) }));
    return g;
}

// ---- block-size independence incl. loop, locate, timed swap with crossfade ----
static void testBlockIndependence()
{
    std::printf ("block-size independence (64/256/512/1024/4096)\n");
    Out ref;
    for (int bi = 0; bi < 5; ++bi)
    {
        Engine e; e.setSampleRate (48000.0);
        Controller c (e);
        CHECK (c.setGraph (fixtureGraph()).empty(), "setGraph");
        CHECK (c.setLoop (2000, 9000, true).empty(), "loop");
        CHECK (c.play (100).empty(), "play at 100");
        CHECK (c.locate (5000, 20000).empty(), "locate at 20000");
        GraphSpec g2 = fixtureGraph();
        g2.tracks[0].clips[0] = sine (0, 20000, 440.0f, 0.25f); // changed clip: crossfaded
        g2.tracks.push_back (track ("e", 0.7f, -1.0f, { dc (0, 100000, 0.05f) }));
        CHECK (c.setGraph (g2, 40000).empty(), "swap at 40000");
        Out o = renderAll (e, 65536, kSizes[bi]);
        if (bi == 0) ref = o;
        else CHECK (same (ref, o), "output identical to the 64-frame reference");
        float peak = 0; for (float v : o.l) peak = std::max (peak, std::abs (v));
        CHECK (peak > 0.05f, "fixture is audible");
        CHECK (e.stats().lateCommands == 0, "no late commands");
    }
}

// ---- sample-accurate start: play at output sample N with a click at timeline 0, and click at timeline N ----
static void testSampleAccurate()
{
    std::printf ("sample-accurate start/stop/locate\n");
    const int64_t Ns[] = { 1, 63, 64, 65, 300, 1023, 4095, 4096, 5000 };
    for (int64_t N : Ns)
        for (int bs : kSizes)
        {
            Engine e; e.setSampleRate (48000.0);
            Controller c (e);
            GraphSpec g; g.tracks.push_back (track ("t", 1.0f, 0.0f, { click (0, 0.8f) }));
            CHECK (c.setGraph (g).empty(), "graph");
            CHECK (c.play (N).empty(), "play at N");
            Out o = renderAll (e, 8192 + 4096, bs);
            int first = -1, count = 0;
            for (size_t i = 0; i < o.l.size(); ++i) if (o.l[i] != 0.0f) { if (first < 0) first = (int) i; ++count; }
            CHECK (first == (int) N && count == 1, "click lands exactly at N");
            CHECK (std::abs (o.l[(size_t) N] - 0.8f * 0.70710678f) < 1e-6f, "click amplitude");
        }
    // clip at timeline N, play from 0 at output 0
    for (int64_t N : { 1, 200, 4096, 6000 })
        for (int bs : kSizes)
        {
            Engine e; e.setSampleRate (48000.0);
            Controller c (e);
            GraphSpec g; g.tracks.push_back (track ("t", 1.0f, 0.0f, { click (N, 0.5f) }));
            c.setGraph (g); c.play (0);
            Out o = renderAll (e, 8192, bs);
            int first = -1; for (size_t i = 0; i < o.l.size(); ++i) if (o.l[i] != 0.0f) { first = (int) i; break; }
            CHECK (first == (int) N, "clip at timeline N starts at output N");
        }
    // stop at M: a DC clip sounds exactly [0, M)
    for (int bs : kSizes)
    {
        Engine e; e.setSampleRate (48000.0);
        Controller c (e);
        GraphSpec g; g.tracks.push_back (track ("t", 1.0f, 0.0f, { dc (0, 100000, 0.5f) }));
        c.setGraph (g); c.play (0); c.stop (1500); c.locate (0, 3000); c.play (3000);
        Out o = renderAll (e, 6000, bs);
        CHECK (o.l[1499] != 0.0f && o.l[1500] == 0.0f && o.l[2999] == 0.0f && o.l[3000] != 0.0f, "stop at 1500 / play again at 3000 exact");
    }
}

// ---- graph swap: identical graph = no change; changed clip = bounded step (the crossfade rule) ----
static void testSwapContinuity()
{
    std::printf ("graph swap continuity\n");
    for (int bs : kSizes)
    {
        GraphSpec g; g.tracks.push_back (track ("t", 1.0f, 0.0f, { sine (0, 200000, 300.0f, 0.5f) }));
        Engine e1; e1.setSampleRate (48000.0); Controller c1 (e1); c1.setGraph (g); c1.play (0);
        Out plain = renderAll (e1, 20000, bs);
        Engine e2; e2.setSampleRate (48000.0); Controller c2 (e2); c2.setGraph (g); c2.play (0);
        c2.setGraph (g, 7777);
        Out swapped = renderAll (e2, 20000, bs);
        // old*(1-w) + new*w of equal values is equal to within one float rounding step
        float maxDiff = 0;
        for (size_t i = 0; i < plain.l.size(); ++i) maxDiff = std::max (maxDiff, std::max (std::abs (plain.l[i] - swapped.l[i]), std::abs (plain.r[i] - swapped.r[i])));
        CHECK (maxDiff < 1.0e-6f, "swapping an identical graph changes nothing (within float rounding)");

        GraphSpec d1; d1.tracks.push_back (track ("t", 1.0f, 0.0f, { dc (0, 200000, 0.5f) }));
        GraphSpec d2; d2.tracks.push_back (track ("t", 1.0f, 0.0f, { dc (0, 200000, 0.25f) }));
        Engine e3; e3.setSampleRate (48000.0); Controller c3 (e3); c3.setGraph (d1); c3.play (0); c3.setGraph (d2, 5000);
        Out o = renderAll (e3, 12000, bs);
        float maxStep = 0;
        for (size_t i = 1; i < o.l.size(); ++i) maxStep = std::max (maxStep, std::abs (o.l[i] - o.l[i - 1]));
        const float bound = 0.25f * 0.70710678f / (float) kCrossfadeSamples * 1.05f;
        CHECK (maxStep <= bound, "no step larger than the crossfade slope");
        CHECK (std::abs (o.l[4999] - 0.5f * 0.70710678f) < 1e-6f && std::abs (o.l[5000 + kCrossfadeSamples] - 0.25f * 0.70710678f) < 1e-6f, "levels before and after the fade");
        // old graph freed off the audio thread
        c3.reclaim();
        CHECK (c3.ownedGraphs() == 1, "old graph reclaimed by the control thread");
    }
}

// ---- graph reclaim vs the audio thread's Swap (REVIEW-1.6.12 H1) ----
// The audio thread renders tiny blocks flat out (so swaps apply while the control thread is inside reclaim()); the control
// thread publishes graphs (crossfade and cut swaps) and calls reclaim() in a spin until each swap applied. After every
// reclaim the graphs the engine reports as current and fading must still be owned: generations only grow, so a freed graph
// can never legitimately become current/fading again, and a miss means reclaim freed a graph the audio thread was rendering.
static void testGraphReclaimRace()
{
    std::printf ("graph reclaim vs audio-thread swap\n");
    Engine e; e.setSampleRate (48000.0); e.setDriven (true);
    Controller c (e);
    GraphSpec g[2];
    g[0].tracks.push_back (track ("t", 1.0f, 0.0f, { dc (0, 100000000, 0.5f) }));
    g[1].tracks.push_back (track ("t", 1.0f, 0.0f, { dc (0, 100000000, 0.25f) }));
    c.setGraph (g[0]); c.play();
    std::atomic<bool> stopAudio { false }, badSample { false };
    std::atomic<long> blocks { 0 };
    std::thread audio ([&] {
        std::vector<float> l (16), r (16);
        const float maxLevel = 0.5f * 0.70710678f + 1e-4f;
        while (! stopAudio.load())
        {
            e.render (l.data(), r.data(), 16);
            for (size_t i = 0; i < l.size(); ++i)
                if (! std::isfinite (l[i]) || ! std::isfinite (r[i]) || std::abs (l[i]) > maxLevel || std::abs (r[i]) > maxLevel) badSample = true;
            blocks++;
        }
    });
    long swaps = 0, misses = 0;
    const auto t0 = std::chrono::steady_clock::now();
    for (int i = 0; misses == 0 && std::chrono::steady_clock::now() - t0 < std::chrono::milliseconds (2000); ++i)
    {
        const uint32_t before = e.currentGen();
        if (! c.setGraph (g[i & 1], -1, (i % 3) == 0).empty()) { c.reclaim(); std::this_thread::yield(); continue; }
        ++swaps;
        for (int k = 0; k < 200000; ++k)
        {
            c.reclaim();
            const uint32_t cur = e.currentGen(), fad = e.fadingGen();
            if ((cur != 0 && ! c.ownsGen (cur)) || (fad != 0 && ! c.ownsGen (fad))) { ++misses; break; }
            if (cur != before) break;
        }
    }
    stopAudio = true; audio.join();
    std::printf ("  %ld swaps, %ld audio blocks, %ld reclaimed-while-referenced\n", swaps, blocks.load(), misses);
    CHECK (swaps > 100, "the stress published graphs");
    CHECK (misses == 0, "reclaim never frees the current or fading graph");
    CHECK (! badSample.load(), "audio output stays finite and in range while graphs are swapped and reclaimed");
}

// ---- queue: producer/consumer stress, parameter flood, transport never dropped, full-queue policy ----
static void testQueueStress()
{
    std::printf ("queue stress and flood\n");
    {
        // SPSC ring: producer thread pushes 200k locates (each blocks the producer, not the consumer, when full); consumer renders.
        Engine e; e.setSampleRate (48000.0); e.setDriven (true);
        Controller c (e);
        GraphSpec g; g.tracks.push_back (track ("t", 1.0f, 0.0f, { dc (0, 1000000, 0.1f) }));
        c.setGraph (g); c.play();
        std::atomic<bool> stopAudio { false };
        std::atomic<long> maxUs { 0 };
        std::thread audio ([&] {
            std::vector<float> l (256), r (256);
            while (! stopAudio.load())
            {
                const auto t0 = std::chrono::steady_clock::now();
                { RtGuard gd; e.render (l.data(), r.data(), 256); }
                const long us = (long) std::chrono::duration_cast<std::chrono::microseconds> (std::chrono::steady_clock::now() - t0).count();
                if (us > maxUs.load()) maxUs.store (us);
                std::this_thread::sleep_for (std::chrono::microseconds (100));
            }
        });
        const long total = 20000;
        for (long i = 0; i < total; ++i)
            if (! c.locate (i % 5000).empty()) { CHECK (false, "transport command refused"); break; }
        // wait until the audio thread consumed everything, then the final locate must have won
        std::this_thread::sleep_for (std::chrono::milliseconds (200));
        c.locate (123456);
        std::this_thread::sleep_for (std::chrono::milliseconds (300));
        stopAudio = true; audio.join();
        const auto s = e.stats();
        CHECK (s.playhead >= 123456, "final locate applied after the flood");
        CHECK (gAllocs.load() == 0, "no allocation in the callback (stress)");
        std::printf ("  20000 transport commands applied; slowest callback %ld us\n", maxUs.load());
    }
    {
        // 10,000 parameter changes in about 100 ms while audio runs; the last value wins; the callback never waits.
        Engine e; e.setSampleRate (48000.0); e.setDriven (true);
        Controller c (e);
        GraphSpec g; g.tracks.push_back (track ("t", 1.0f, 0.0f, { dc (0, 10000000, 0.5f) }));
        c.setGraph (g); c.play();
        std::atomic<bool> stopAudio { false };
        std::atomic<long> maxUs { 0 }, blocks { 0 };
        std::thread audio ([&] {
            std::vector<float> l (64), r (64);
            while (! stopAudio.load())
            {
                const auto t0 = std::chrono::steady_clock::now();
                { RtGuard gd; e.render (l.data(), r.data(), 64); }
                const long us = (long) std::chrono::duration_cast<std::chrono::microseconds> (std::chrono::steady_clock::now() - t0).count();
                if (us > maxUs.load()) maxUs.store (us);
                blocks++;
                std::this_thread::sleep_for (std::chrono::microseconds (500));
            }
        });
        const long blocksBefore = blocks.load();
        const auto t0 = std::chrono::steady_clock::now();
        for (int i = 0; i < 10000; ++i)
        {
            ParamUpdate u; u.gain = (float) (i % 400) / 100.0f; u.pan = ((i % 200) - 100) / 100.0f; u.mute = (i % 3) == 0;
            CHECK (c.setTrack ("t", u).empty(), "param");
        }
        ParamUpdate fin; fin.gain = 0.25f; fin.pan = -1.0f; fin.mute = false;
        c.setTrack ("t", fin);
        const auto ms = std::chrono::duration_cast<std::chrono::milliseconds> (std::chrono::steady_clock::now() - t0).count();
        const long blocksAtFinal = blocks.load();
        // Bounded wait instead of a fixed 100 ms: on a loaded PC the audio thread may get little CPU, so keep it running
        // until it has rendered > 20 blocks in total AND >= 4 blocks after the last command (the flood did not stall it),
        // or 3 s elapsed. The assertions below are unchanged.
        const auto waitStart = std::chrono::steady_clock::now();
        while ((blocks.load() <= 20 || blocks.load() - blocksAtFinal < 4)
               && std::chrono::steady_clock::now() - waitStart < std::chrono::seconds (3))
            std::this_thread::sleep_for (std::chrono::milliseconds (5));
        const long waitedMs = (long) std::chrono::duration_cast<std::chrono::milliseconds> (std::chrono::steady_clock::now() - waitStart).count();
        std::vector<float> l (64), r (64);
        stopAudio = true; audio.join();
        e.setDriven (false);
        e.render (l.data(), r.data(), 64); // settle: after a few blocks the glide has reached the final value
        for (int i = 0; i < 8; ++i) e.render (l.data(), r.data(), 64);
        // pan -1 => left gets cos(0)=1, right gets sin(0)=0; gain .25, dc .5 => 0.125
        CHECK (std::abs (l[63] - 0.125f) < 1e-5f && std::abs (r[63]) < 1e-5f, "final parameter values won");
        CHECK (blocks.load() > 20, "audio kept running during the flood");
        CHECK (blocks.load() - blocksAtFinal >= 4, "audio kept rendering after the flood (not stalled)");
        CHECK (gAllocs.load() == 0, "no allocation in the callback (flood)");
        std::printf ("  10000 parameter commands in %lld ms; slowest 64-frame callback %ld us over %ld blocks (%ld before, %ld at last command, waited %ld ms)\n",
                     (long long) ms, maxUs.load(), blocks.load(), blocksBefore, blocksAtFinal, waitedMs);
    }
    {
        // Full-queue policy: nobody consumes (driven, no audio thread): the ring fills, the producer gets a clean error, nothing is dropped.
        Engine e; e.setSampleRate (48000.0); e.setDriven (true);
        Controller c (e);
        c.timeoutMs = 50;
        int ok = 0;
        for (uint32_t i = 0; i < kQueueCapacity + 10; ++i) { if (c.locate (i).empty()) ++ok; else break; }
        CHECK (ok == (int) kQueueCapacity, "exactly kQueueCapacity commands accepted, then a defined error");
        std::vector<float> l (64), r (64);
        for (int i = 0; i < 100; ++i) e.render (l.data(), r.data(), 64); // pending list holds 256, the rest waits in the ring
        // 100 blocks drained all 4096 (256 per block), applied in order: the playhead ends on the last locate (4095) + nothing is lost
        CHECK (e.stats().playhead == (int64_t) kQueueCapacity - 1, "every queued transport command was applied, in order");
    }
}

static void testGraphRejected()
{
    std::printf ("malformed graph rejected whole\n");
    Engine e; e.setSampleRate (48000.0);
    Controller c (e);
    GraphSpec ok; ok.tracks.push_back (track ("t", 1.0f, 0.0f, { dc (0, 1000, 0.5f) }));
    c.setGraph (ok); c.play (0);
    GraphSpec bad; bad.tracks.push_back (track ("t", 9.0f, 0.0f, { dc (0, 1000, 0.5f) }));
    CHECK (! c.setGraph (bad).empty(), "gain 9 rejected");
    bad.tracks[0].gain = 1.0f; bad.tracks[0].clips[0].length = 0;
    CHECK (! c.setGraph (bad).empty(), "zero length rejected");
    bad.tracks[0].clips[0].length = 10; bad.tracks.push_back (track ("t", 1.0f, 0.0f, {}));
    CHECK (! c.setGraph (bad).empty(), "duplicate id rejected");
    GraphSpec nan; nan.tracks.push_back (track ("t", std::nanf (""), 0.0f, {}));
    CHECK (! c.setGraph (nan).empty(), "NaN rejected");
    CHECK (! c.setTrack ("nope", {}).empty(), "unknown track rejected");
    CHECK (! c.locate (-kMaxCountIn - 1).empty() && c.locate (-1).empty() && ! c.setLoop (10, 10, true).empty(), "bad transport values rejected");
    Out o = renderAll (e, 512, 128);
    CHECK (std::abs (o.l[10] - 0.5f * 0.70710678f) < 1e-6f, "previous graph still plays");
}

static void testOverrunCounter()
{
    std::printf ("overrun and late counters\n");
    Engine e; e.setSampleRate (48000.0);
    Controller c (e);
    GraphSpec g; g.tracks.push_back (track ("t", 1.0f, 0.0f, { sine (0, 100000, 440.0f, 0.5f) }));
    c.setGraph (g); c.play (0);
    e.budgetScale = 1.0e-6; // pretend the time budget is a millionth of real: every callback overruns
    renderAll (e, 4096, 256);
    CHECK (e.stats().overruns >= 16, "overruns counted");
    e.budgetScale = 1.0;
    c.locate (0, 10); // 10 is in the past (clock is 4096)
    renderAll (e, 256, 256);
    CHECK (e.stats().lateCommands == 1, "late command counted and still applied");
}

// NATIVE-rt-thread-priority-and-stall-fix: the worst-blocks recorder (audio thread, allocation-free), its phase attribution and
// reset; the Windows thread/timer/memory helpers apply and revert.
static void testStallRecorder()
{
    std::printf ("stall recorder: worst blocks, phases, reset, no allocation; rt thread/memory helpers\n");
    Engine e; e.setSampleRate (48000.0);
    Controller c (e);
    StallRecord r[Engine::kStallSlots];
    CHECK (e.stalls (r) == 0, "no stalls before the first block");
    c.setGraph (fixtureGraph()); c.play (0);
    c.setGraph (fixtureGraph(), 2000); // a swap + crossfade inside the run
    e.budgetScale = 1.0e-6;             // every block is far over budget
    const long before = gAllocs.load();
    renderAll (e, 8192, 256);
    CHECK (gAllocs.load() == before, "stall recording allocates nothing on the audio thread");
    const int n = e.stalls (r);
    CHECK (n == Engine::kStallSlots, "worst list full after 32 over-budget blocks");
    bool sorted = true, sane = true;
    for (int i = 0; i < n; ++i)
    {
        if (i > 0 && r[i].score > r[i - 1].score) sorted = false;
        if (! (r[i].score > 1.0f) || r[i].frames != 256 || r[i].busyNs < r[i].drainNs || r[i].phase > (uint8_t) StallPhase::Schedule) sane = false;
    }
    CHECK (sorted, "stalls come worst first");
    CHECK (sane, "stall records: over budget, block size, busy >= drain, valid phase");
    // A block whose start is late by far more than its work is attributed to scheduling.
    e.budgetScale = 1.0;
    e.resetStalls();
    renderAll (e, 256, 256);
    std::this_thread::sleep_for (std::chrono::milliseconds (30));
    renderAll (e, 256, 256);
    const int m = e.stalls (r);
    CHECK (m == 2, "reset forgets the old list");
    CHECK (m >= 1 && r[0].phase == (uint8_t) StallPhase::Schedule && r[0].lateNs > 20000000, "a 30 ms late start is phase schedule");
    // setDriven (a device (re)start) is not a late block
    e.resetStalls(); e.setDriven (false);
    std::this_thread::sleep_for (std::chrono::milliseconds (30));
    renderAll (e, 256, 256);
    CHECK (e.stalls (r) == 1 && r[0].lateNs == 0, "first block after setDriven has no lateness");

    // Thread priority and memory helpers (no device needed).
    std::thread t ([] {
        mmrt::ScopedRtThread rt;
#ifdef _WIN32
        CHECK (rt.priority() == mmrt::RtPriority::Mmcss || rt.priority() == mmrt::RtPriority::TimeCritical, "audio-thread priority applied (MMCSS or TIME_CRITICAL)");
        CHECK (rt.priority() != mmrt::RtPriority::TimeCritical || GetThreadPriority (GetCurrentThread()) == THREAD_PRIORITY_TIME_CRITICAL, "fallback really set TIME_CRITICAL");
#endif
    });
    t.join();
    mmrt::ScopedTimerResolution tr;
#ifdef _WIN32
    CHECK (tr.active(), "1 ms timer resolution granted");
    CHECK (mmrt::reserveWorkingSet() > 0, "working-set floor accepted");
    std::vector<float> buf (1 << 18, 0.0f);
    const auto lockedBefore = mmrt::rtMemoryCounters().lockedBytes;
    CHECK (mmrt::lockRealtimeMemory (buf.data(), buf.size() * sizeof (float)), "engine-lifetime buffer locked");
    CHECK (mmrt::rtMemoryCounters().lockedBytes - lockedBefore == buf.size() * sizeof (float), "locked bytes counted");
    VirtualUnlock (buf.data(), buf.size() * sizeof (float));
    Engine e2; e2.setSampleRate (48000.0);
    CHECK (e2.lockRealtimeRegions (&mmrt::lockRealtimeMemory) > (size_t) 4 << 20, "engine regions include the bus buffers");
#endif
}

static void testNoAllocation()
{
    std::printf ("no allocation in render (guarded)\n");
    Engine e; e.setSampleRate (44100.0);
    Controller c (e);
    c.setGraph (fixtureGraph()); c.setLoop (100, 5000, true); c.play (0);
    c.setGraph (fixtureGraph(), 3000);
    const long before = gAllocs.load();
    renderAll (e, 20000, 333);
    CHECK (gAllocs.load() == before, "zero allocations while rendering, applying commands, looping and crossfading");
}

// ---- soak: paced like a real device ----
// QB-music-pro-readiness-1 cp2: the old pacer slept with sleep_for(1 ms). On this Windows 11 build a process-wide timeBeginPeriod(1) is
// not honoured for a console process without a visible window, so sleep_for(1 ms) can take ~15.6 ms; for 256/512-frame buffers
// (5.3/10.7 ms) one late wake already misses the deadline. `legacy` keeps that pacer for comparison; the default waits on a
// high-resolution waitable timer (falls back to legacy when the OS lacks it) so the soak measures the engine, not the OS timer.
static void sleepStats ()
{
    double mx = 0, sum = 0; const int n = 200;
    for (int i = 0; i < n; ++i)
    {
        const auto a = std::chrono::steady_clock::now();
        std::this_thread::sleep_for (std::chrono::milliseconds (1));
        const double ms = std::chrono::duration<double, std::milli> (std::chrono::steady_clock::now() - a).count();
        sum += ms; mx = std::max (mx, ms);
    }
    std::printf ("SLEEP sleep_for(1 ms) x%d: mean %.2f ms, max %.2f ms\n", n, sum / n, mx);
}

// NATIVE-rt-thread-priority-and-stall-fix: the pacer thread gets what the service's audio thread gets (MMCSS Pro Audio high,
// 1 ms timer resolution, working-set floor, engine buffers prefaulted + locked), unless `noprio` asks for the old baseline.
struct PacerRt
{
    bool on;
    mmrt::ScopedTimerResolution timer;
    std::optional<mmrt::ScopedRtThread> prio;
    int ws = 0;
    explicit PacerRt (bool enable) : on (enable)
    {
        if (! on) { std::printf ("SOAKRT baseline (noprio): normal thread priority, no working-set floor, no memory locking\n"); return; }
        prio.emplace();
        ws = mmrt::reserveWorkingSet();
        std::printf ("SOAKRT thread: %s; timer 1 ms: %s; working-set floor: %s\n", mmrt::rtPriorityName (prio->priority()),
                     timer.active() ? "yes" : "no", ws == 2 ? "hard 128 MB" : (ws == 1 ? "soft 128 MB" : "refused"));
    }
    void lock (Engine& e)
    {
        if (! on) return;
        const size_t b = e.lockRealtimeRegions (&mmrt::lockRealtimeMemory);
        const auto& c = mmrt::rtMemoryCounters();
        std::printf ("SOAKRT engine regions %.1f MB passed to lock; locked total %.1f MB, lock failures %llu\n", (double) b / 1048576.0,
                     (double) c.lockedBytes / 1048576.0, (unsigned long long) c.lockFailures);
    }
};

// How long before each due time the pacer stops waiting on the timer and spins. The old fixed 2 ms meant that at 64 frames
// (1.33 ms period) the pacer spun ~100 % of the time; an MMCSS thread that never blocks exhausts its share (SystemResponsiveness)
// and is demoted, which a real WASAPI thread (blocks on an event every period) never does. Default: min(2 ms, period / 4).
// NATIVE-rt-64frame-real-device-and-pacer cp3: periods under 2 ms (64 frames at 48 kHz = 1333 us) spin 3/4 of the period
// (1000 us at 64): the timer wake lands about one 1 ms tick late, so a 333 us margin missed 14 times in 240 s, 667 us once,
// 1000 us never (quiet PC, benchmarks doc). The thread still blocks every period. 128 frames and up keep period / 4.
// `spin<us>` on the command line forces a margin (e.g. spin2000 = the old pacer) for A/B runs.
static long gSpinUs = -1;
static std::chrono::steady_clock::duration spinMargin (double periodSeconds)
{
    const double periodUs = periodSeconds * 1.0e6;
    const long us = gSpinUs >= 0 ? gSpinUs : (periodUs < 2000.0 ? (long) (periodUs * 0.75) : std::min (2000L, (long) (periodUs / 4.0)));
    return std::chrono::duration_cast<std::chrono::steady_clock::duration> (std::chrono::microseconds (us));
}

// NATIVE-rt-64frame-real-device-and-pacer cp2: `pacer=event` makes the soak look like a WASAPI event-driven device. A separate
// ticker thread (same real-time setup as the audio thread) waits for each period boundary on the high-resolution timer (+ the
// spin margin) and signals an auto-reset event; the audio thread only blocks on that event, renders, and blocks again. The
// ticker publishes the period index it signalled, so a block that finds periods already gone (the event coalesces) counts
// those periods as misses, like a device that skipped them.
static bool gEventPacer = false;
#ifdef _WIN32
class EventTicker
{
public:
    EventTicker (std::chrono::steady_clock::time_point start, double periodSeconds, std::chrono::steady_clock::duration spin, bool rtSetup)
        : t0 (start), period (periodSeconds), margin (spin), rt (rtSetup)
    {
        ev = CreateEventW (nullptr, FALSE, FALSE, nullptr);
        timer = CreateWaitableTimerExW (nullptr, nullptr, 0x00000002 /* CREATE_WAITABLE_TIMER_HIGH_RESOLUTION */, TIMER_ALL_ACCESS);
        th = std::thread ([this] { run(); });
    }
    ~EventTicker() { stopFlag = true; th.join(); CloseHandle (ev); if (timer != nullptr) CloseHandle (timer); }
    // Blocks until the next signal; returns the newest period index signalled so far.
    long long wait() { WaitForSingleObject (ev, INFINITE); return tick.load (std::memory_order_acquire); }
    const char* priorityName() const { return prioName.load(); }
private:
    void run()
    {
        std::optional<mmrt::ScopedRtThread> prio;
        if (rt) { prio.emplace(); prioName = mmrt::rtPriorityName (prio->priority()); }
        for (long long k = 1; ! stopFlag; ++k)
        {
            const auto due = t0 + std::chrono::duration_cast<std::chrono::steady_clock::duration> (std::chrono::duration<double> (period * (double) k));
            while (std::chrono::steady_clock::now() < due)
            {
                const auto left = due - std::chrono::steady_clock::now();
                if (left <= margin) continue;
                if (timer == nullptr) { std::this_thread::sleep_for (std::chrono::milliseconds (1)); continue; }
                LARGE_INTEGER dueTime; dueTime.QuadPart = -(std::chrono::duration_cast<std::chrono::nanoseconds> (left - margin).count() / 100);
                SetWaitableTimer (timer, &dueTime, 0, nullptr, nullptr, FALSE);
                WaitForSingleObject (timer, INFINITE);
            }
            tick.store (k, std::memory_order_release);
            SetEvent (ev);
        }
    }
    std::chrono::steady_clock::time_point t0;
    double period;
    std::chrono::steady_clock::duration margin;
    bool rt;
    HANDLE ev = nullptr, timer = nullptr;
    std::atomic<long long> tick { 0 };
    std::atomic<bool> stopFlag { false };
    std::atomic<const char*> prioName { "normal (noprio)" };
    std::thread th;
};
#endif

// NATIVE-rt-64frame-preemption-gaps cp1: `gaps` adds a test-only, allocation-free gap recorder to the timer pacer. For every block
// whose render starts more than 2 ms after its due time it keeps: wall time, the CPU the thread ran on when it started waiting
// and when it started rendering (GetCurrentProcessorNumber), how late the last high-resolution timer wait returned, and the
// longest step between two consecutive spin samples together with the thread's own cycle count across that step
// (QueryThreadCycleTime: interrupt/DPC time is not charged to the thread, so ~0 cycles = the thread was not running).
// Classes: wake-late (the timer returned > 1 ms late: the thread was not run after its timer expired), spin-preempted (a spin
// step > 1 ms during which the thread ran < 20 % of the time), spin-running (a long step with the thread running: should not
// happen), catch-up (no wait at all: the block was already due because an earlier block started late). `affinity=last` pins the pacer thread to the last logical CPU, `affinity=not0` to every CPU but CPU 0.
static bool gGaps = false;
static bool gLoudness = false; // DAW-GAP-MT1: soak/soakbuf with the master tap on and a loudness analyser thread draining it
static bool gKeyed = false;    // soak/soakbuf: t0 keys compressors on t1..t4 and a gate on t5 (sidechain key edges under pacing)
static const char* gAffinity = nullptr;
#ifdef _WIN32
struct GapRecord { double atS, lateUs, wakeLateUs, stepUs, stepRanUs; int cpuBefore, cpuAfter; const char* cls; };
struct GapRecorder
{
    static constexpr int kSlots = 64;
    GapRecord rec[kSlots] {};
    int n = 0;
    long long total = 0, wakeLate = 0, spinPreempted = 0, spinRunning = 0, catchUp = 0, cpuChanged = 0;
    double cyclesPerUs = 0.0;
    void add (const GapRecord& g)
    {
        ++total;
        if (g.cls[0] == 'w') ++wakeLate; else if (g.cls[5] == 'p') ++spinPreempted; else if (g.cls[0] == 's') ++spinRunning; else ++catchUp;
        if (g.cpuBefore != g.cpuAfter) ++cpuChanged;
        if (n < kSlots) rec[n++] = g;
    }
};
static unsigned long long threadCycles() { ULONG64 c = 0; QueryThreadCycleTime (GetCurrentThread(), &c); return (unsigned long long) c; }
static double calibrateCyclesPerUs()
{
    const auto a = std::chrono::steady_clock::now(); const auto c0 = threadCycles();
    while (std::chrono::steady_clock::now() - a < std::chrono::milliseconds (20)) {}
    const double us = std::chrono::duration<double, std::micro> (std::chrono::steady_clock::now() - a).count();
    return (double) (threadCycles() - c0) / us;
}
static void applyAffinity()
{
    if (gAffinity == nullptr) { std::printf ("SOAKAFFINITY default (no pinning)\n"); return; }
    DWORD_PTR proc = 0, sys = 0;
    GetProcessAffinityMask (GetCurrentProcess(), &proc, &sys);
    DWORD_PTR mask = 0;
    if (std::string (gAffinity) == "last") { for (int i = (int) (sizeof (DWORD_PTR) * 8) - 1; i >= 0; --i) if (proc & ((DWORD_PTR) 1 << i)) { mask = (DWORD_PTR) 1 << i; break; } }
    else if (std::string (gAffinity) == "not0") mask = proc & ~(DWORD_PTR) 1;
    const DWORD_PTR old = mask != 0 ? SetThreadAffinityMask (GetCurrentThread(), mask) : 0;
    std::printf ("SOAKAFFINITY %s: process mask 0x%llx, pacer thread mask 0x%llx (%s)\n", gAffinity, (unsigned long long) proc,
                 (unsigned long long) mask, old != 0 ? "applied" : "FAILED");
}
static void printGaps (int bs, const GapRecorder& g)
{
    std::printf ("SOAKGAP %d frames: blocks starting > 2 ms late %lld: wake-late %lld, spin-preempted %lld, spin-running %lld, catch-up %lld; cpu changed across the gap %lld (thread cycles/us %.0f)\n",
                 bs, g.total, g.wakeLate, g.spinPreempted, g.spinRunning, g.catchUp, g.cpuChanged, g.cyclesPerUs);
    for (int i = 0; i < g.n; ++i)
        std::printf ("SOAKGAP %d: t=%.3f s, late %.0f us, timer wake late %.0f us, longest spin step %.0f us (thread ran %.0f us), cpu %d -> %d, %s\n",
                     i + 1, g.rec[i].atS, g.rec[i].lateUs, g.rec[i].wakeLateUs, g.rec[i].stepUs, g.rec[i].stepRanUs, g.rec[i].cpuBefore, g.rec[i].cpuAfter, g.rec[i].cls);
}
#endif

static void printStalls (const char* tag, Engine& e)
{
    StallRecord r[Engine::kStallSlots];
    const int n = e.stalls (r);
    for (int i = 0; i < n; ++i)
        std::printf ("%s %d: score %.2f, phase %s, busy %.0f us (drain %.0f, swap %.0f, mix %.0f, out %.0f), late start %.0f us, budget %.0f us, at output sample %lld (t=%.1f s)\n",
                     tag, i + 1, r[i].score, stallPhaseName ((StallPhase) r[i].phase), r[i].busyNs / 1000.0, r[i].drainNs / 1000.0, r[i].swapNs / 1000.0,
                     r[i].mixNs / 1000.0, r[i].outNs / 1000.0, r[i].lateNs / 1000.0, r[i].budgetNs / 1000.0, (long long) r[i].clock, (double) r[i].clock / e.sampleRate());
}

// `onlyBs` > 0 runs just that buffer size (QB-music-pro-readiness-2 long soak: `soak <s> [legacy] <buffer>` via soakbuf); every
// 60 s of a long run prints a progress line with the working set so RAM growth is visible.
static void soak (int seconds, bool legacy, int onlyBs = 0, bool rtSetup = true)
{
    PacerRt pacer (rtSetup);
#ifdef _WIN32
    applyAffinity();
    static GapRecorder gapRec; // static: no allocation in the loop, too big for a comfortable stack frame
    HANDLE hrTimer = legacy ? nullptr : CreateWaitableTimerExW (nullptr, nullptr, 0x00000002 /* CREATE_WAITABLE_TIMER_HIGH_RESOLUTION */, TIMER_ALL_ACCESS);
#else
    void* hrTimer = nullptr;
#endif
    sleepStats();
    std::printf ("SOAK pacer: %s\n", hrTimer != nullptr ? "high-resolution waitable timer" : "sleep_for(1 ms) (legacy)");
    const double sr = 48000.0;
    const std::vector<int> sizes = onlyBs > 0 ? std::vector<int> { onlyBs } : std::vector<int> { 64, 256, 512, 1024 };
    for (int bs : sizes)
    {
        Engine e; e.setSampleRate (sr); e.setDriven (true);
        Controller c (e);
        GraphSpec g;
        for (int t = 0; t < 16; ++t)
        {
            char id[8]; std::snprintf (id, sizeof id, "t%d", t);
            g.tracks.push_back (track (id, 0.5f, (t - 8) / 8.0f, { sine (0, (int64_t) 100000000, 110.0f * (float) (t + 1), 0.05f) }));
        }
        if (gKeyed)
        {
            g.chains = true;
            for (int t = 1; t <= 5; ++t)
            {
                const auto type = t == 5 ? mmdsp::FxType::Gate : mmdsp::FxType::Compressor;
                InsertSpec k; k.type = (uint8_t) type; k.mix = 1.0f; mmdsp::defaultParams (type, k.p.data());
                k.p[6] = 1.0f; k.key = 0; // key source external, from t0
                g.tracks[(size_t) t].inserts = { k };
            }
        }
        if (! c.setGraph (g).empty()) { std::printf ("SOAK %4d frames: graph refused\n", bs); continue; }
        c.play(); c.setLoop (0, 48000 * 5, true);
        pacer.lock (e);
        std::atomic<bool> stopP { false };
        std::thread prod ([&] { int i = 0; while (! stopP) { ParamUpdate u; u.gain = 0.4f + 0.1f * (float) (i++ % 5); c.setTrack ("t3", u); std::this_thread::sleep_for (std::chrono::milliseconds (10)); } });
        // DAW-GAP-MT1 `loudness`: the audio thread copies its output into the tap; this thread drains it every 20 ms into the
        // BS.1770 meter, as the service's control thread does (there every tick, at least every 100 ms).
        mmloud::Meter loud; loud.prepare (sr);
        uint64_t loudFrames = 0;
        std::thread analyser;
        if (gLoudness)
        {
            e.enableMasterTap (true);
            analyser = std::thread ([&] {
                std::vector<float> buf (2 * 8192);
                for (;;)
                {
                    const bool last = stopP.load();
                    for (int n; (n = e.masterTap.read (buf.data(), 8192)) > 0;) { loud.process (buf.data(), n); loudFrames += (uint64_t) n; }
                    if (last) break;
                    std::this_thread::sleep_for (std::chrono::milliseconds (20));
                }
            });
        }
        std::vector<float> l ((size_t) bs), r ((size_t) bs);
        const double period = (double) bs / sr;
        const long long total = (long long) (seconds * sr / bs);
        long long misses = 0;
        const auto spin = spinMargin (period);
        std::printf ("SOAKPACER %d frames: spin margin %lld us\n", bs, (long long) std::chrono::duration_cast<std::chrono::microseconds> (spin).count());
        const double ramStart = workingSetMb();
        double ramMax = ramStart;
#ifdef _WIN32
        if (gGaps) { gapRec = GapRecorder {}; gapRec.cyclesPerUs = calibrateCyclesPerUs(); } // before the clock starts
#endif
        const auto start = std::chrono::steady_clock::now();
#ifdef _WIN32
        if (gEventPacer && ! legacy)
        {
            EventTicker ticker (start, period, spin, rtSetup);
            const long long minute = (long long) (60.0 * sr / bs);
            long long done = -1; // period index of the last block rendered (block 0 starts at `start`)
            long long skipped = 0;
            for (long long k = 0; k < total; )
            {
                if (k > 0)
                {
                    long long n = ticker.wait();
                    while (n < k) n = ticker.wait(); // a stale signal left over after a skip: never render ahead of the device
                    if (n > k) { skipped += n - k; misses += n - k; k = n; } // periods that went by without a block
                }
                if (onlyBs > 0 && k / minute != done / minute && k > 0)
                {
                    ramMax = std::max (ramMax, workingSetMb());
                    if ((k / minute) % 10 == 0) std::printf ("SOAKPROGRESS %d frames: %lld s, misses %lld, ram %.1f MB\n", bs, (long long) (k * bs / sr), misses, workingSetMb());
                }
                e.render (l.data(), r.data(), bs);
                const auto nextDue = start + std::chrono::duration_cast<std::chrono::steady_clock::duration> (std::chrono::duration<double> (period * (double) (k + 1)));
                if (std::chrono::steady_clock::now() > nextDue) ++misses;
                done = k;
                ++k;
            }
            std::printf ("SOAKPACER %d frames: event pacer (ticker thread %s), periods skipped %lld\n", bs, ticker.priorityName(), skipped);
        }
        else if (gGaps && hrTimer != nullptr)
        {
            // Same pacing as the default loop below, plus the gap probe (cp1).
            using clk = std::chrono::steady_clock;
            const auto us = [] (clk::duration d) { return std::chrono::duration<double, std::micro> (d).count(); };
            for (long long k = 0; k < total; ++k)
            {
                if (onlyBs > 0 && k > 0 && k % (long long) (60.0 * sr / bs) == 0)
                {
                    ramMax = std::max (ramMax, workingSetMb());
                    if (k % (long long) (600.0 * sr / bs) == 0) std::printf ("SOAKPROGRESS %d frames: %lld s, misses %lld, ram %.1f MB\n", bs, (long long) (k * bs / sr), misses, workingSetMb());
                }
                const auto due = start + std::chrono::duration_cast<clk::duration> (std::chrono::duration<double> (period * (double) k));
                const int cpuBefore = (int) GetCurrentProcessorNumber();
                auto prevT = clk::now(); auto prevC = threadCycles();
                double stepUs = 0.0, stepRanUs = 0.0, wakeLateUs = 0.0;
                clk::time_point t;
                for (;;)
                {
                    t = clk::now();
                    const auto c = threadCycles();
                    const double s = us (t - prevT);
                    if (s > stepUs) { stepUs = s; stepRanUs = (double) (c - prevC) / gapRec.cyclesPerUs; }
                    prevT = t; prevC = c;
                    if (t >= due) break;
                    const auto left = due - t;
                    if (left <= spin) continue; // spin the last part only
                    LARGE_INTEGER dueTime; dueTime.QuadPart = -(std::chrono::duration_cast<std::chrono::nanoseconds> (left - spin).count() / 100);
                    SetWaitableTimer (hrTimer, &dueTime, 0, nullptr, nullptr, FALSE);
                    WaitForSingleObject (hrTimer, INFINITE);
                    prevT = clk::now(); prevC = threadCycles(); // the blocked wait itself is not a spin step
                    wakeLateUs = std::max (0.0, us (prevT - (t + (left - spin))));
                }
                const double lateUs = us (t - due);
                if (lateUs > 2000.0)
                {
                    const bool longStep = stepUs > 1000.0;
                    const char* cls = wakeLateUs > 1000.0 && wakeLateUs >= stepUs ? "wake-late"
                                    : longStep && stepRanUs < 0.2 * stepUs ? "spin-preempted"
                                    : longStep ? "spin-running" : "catch-up"; // no wait needed: follows a late block
                    gapRec.add ({ us (t - start) / 1.0e6, lateUs, wakeLateUs, stepUs, stepRanUs, cpuBefore, (int) GetCurrentProcessorNumber(), cls });
                }
                e.render (l.data(), r.data(), bs);
                const auto nextDue = start + std::chrono::duration_cast<clk::duration> (std::chrono::duration<double> (period * (double) (k + 1)));
                if (clk::now() > nextDue) ++misses;
            }
        }
        else
#endif
        for (long long k = 0; k < total; ++k)
        {
            if (onlyBs > 0 && k > 0 && k % (long long) (60.0 * sr / bs) == 0)
            {
                ramMax = std::max (ramMax, workingSetMb());
                if (k % (long long) (600.0 * sr / bs) == 0) std::printf ("SOAKPROGRESS %d frames: %lld s, misses %lld, ram %.1f MB\n", bs, (long long) (k * bs / sr), misses, workingSetMb());
            }
            const auto due = start + std::chrono::duration_cast<std::chrono::steady_clock::duration> (std::chrono::duration<double> (period * (double) k));
            while (std::chrono::steady_clock::now() < due)
            {
                const auto left = due - std::chrono::steady_clock::now();
                if (left <= spin) continue; // spin the last part only
#ifdef _WIN32
                if (hrTimer != nullptr)
                {
                    LARGE_INTEGER dueTime; dueTime.QuadPart = -(std::chrono::duration_cast<std::chrono::nanoseconds> (left - spin).count() / 100);
                    SetWaitableTimer (hrTimer, &dueTime, 0, nullptr, nullptr, FALSE);
                    WaitForSingleObject (hrTimer, INFINITE);
                    continue;
                }
#endif
                std::this_thread::sleep_for (std::chrono::milliseconds (1));
            }
            e.render (l.data(), r.data(), bs);
            const auto nextDue = start + std::chrono::duration_cast<std::chrono::steady_clock::duration> (std::chrono::duration<double> (period * (double) (k + 1)));
            if (std::chrono::steady_clock::now() > nextDue) ++misses;
        }
        stopP = true; prod.join();
        if (analyser.joinable()) analyser.join();
        const auto s = e.stats();
        if (gKeyed) std::printf ("SOAKKEY %4d frames: 5 keyed inserts (4 compressors + 1 gate keyed from t0)\n", bs);
        std::printf ("SOAK %4d frames: %d s, 16 tracks sine + loop: deadline misses (xruns) %lld, callback overruns %llu, cpu avg %.2f%%, cpu peak %.2f%%, late commands %llu\n",
                     bs, seconds, misses, (unsigned long long) s.overruns, s.cpuAvg * 100.0, s.cpuPeak * 100.0, (unsigned long long) s.lateCommands);
        if (gLoudness)
        {
            const auto lr = loud.read();
            std::printf ("SOAKLOUD %4d frames: analysis on: %llu frames analysed, tap drops %llu blocks (%llu frames), integrated %.2f LUFS, short-term %.2f LUFS, LRA %.2f LU, true peak %.2f dBTP\n",
                         bs, (unsigned long long) loudFrames, (unsigned long long) e.masterTap.drops.load(), (unsigned long long) e.masterTap.droppedFrames.load(),
                         lr.integrated, lr.shortTerm, lr.lra, mmloud::dbOf (std::max (lr.truePeak[0], lr.truePeak[1])));
        }
        else std::printf ("SOAKLOUD %4d frames: analysis off\n", bs);
        std::printf ("SOAKRAM %4d frames: working set start %.1f MB, max %.1f MB, end %.1f MB\n", bs, ramStart, std::max (ramMax, workingSetMb()), workingSetMb());
        printStalls ("SOAKSTALL", e);
#ifdef _WIN32
        if (gGaps && hrTimer != nullptr && ! gEventPacer) printGaps (bs, gapRec);
#endif
    }
#ifdef _WIN32
    if (hrTimer != nullptr) CloseHandle (hrTimer);
#endif
}

// QB-music-pro-readiness-3 cp1: many-track project under real-time pacing. Even tracks play a sine clip, odd tracks an instrument
// STAND-IN (8 saw voices + one-pole low pass, a polyphonic-synth-sized load; NOT the shipped PolySynth, which needs JUCE and
// cannot link into this plain C++ test). Every track has real Eq + Compressor inserts; the first 8 also a real Reverb.
// Three equal phases: steady, dynamic edits (insert add/remove every 100 ms, graph swap with 4 tracks fewer/more every 2 s),
// seek storm (loop on, locate every 100 ms). Misses are counted per phase against the device period.
class StandInVoices final : public MonoSource
{
public:
    StandInVoices (uint64_t owner, double rate, int seed) : MonoSource (owner, rate), base (55.0 * (1 + seed % 5)) {}
    bool renderMono (float* out, int frames, const MonoSourceContext&) noexcept override
    {
        for (int i = 0; i < frames; ++i)
        {
            float s = 0.0f;
            for (int v = 0; v < 8; ++v) { ph[v] += (float) (base * (1.0 + 0.5 * v) / preparedSampleRate); if (ph[v] >= 1.0f) ph[v] -= 1.0f; s += (2.0f * ph[v] - 1.0f); }
            lp += 0.2f * (s * 0.02f - lp);
            out[i] = lp;
        }
        return true;
    }
private:
    double base; float ph[8] {}; float lp = 0.0f;
};

static GraphSpec manyTracksGraph (Engine& e, int n, double sr)
{
    GraphSpec g;
    for (int t = 0; t < n; ++t)
    {
        char id[8]; std::snprintf (id, sizeof id, "t%d", t);
        TrackSpec ts = track (id, 0.4f, ((t % 9) - 4) / 5.0f, { sine (0, (int64_t) 100000000, 110.0f * (float) (1 + t % 12), 0.03f) });
        if (t % 2 == 1) { ts.clips.clear(); ts.instrument = std::make_shared<StandInVoices> (e.monoSourceOwner(), sr, t); }
        g.tracks.push_back (std::move (ts));
    }
    return g;
}

static int gSoakWorkers = 0; // DAW-MC2: trailing `workers=N` installs N graph workers (MMCSS unless `noprio`)

static void tracksSoak (int seconds, int nTracks, int bs, bool rtSetup = true)
{
    PacerRt pacer (rtSetup);
#ifdef _WIN32
    HANDLE hrTimer = CreateWaitableTimerExW (nullptr, nullptr, 0x00000002, TIMER_ALL_ACCESS);
#else
    void* hrTimer = nullptr;
#endif
    const double sr = 48000.0;
    Engine e (true); e.setSampleRate (sr);
    if (gSoakWorkers > 0) e.setWorkerHost (std::make_unique<GraphWorkers> (e, gSoakWorkers, rtSetup));
    e.setDriven (true);
    Controller c (e);
    using mmdsp::FxType;
    auto fx = [] (FxType t) { InsertSpec s; s.type = (uint8_t) t; s.mix = 1.0f; mmdsp::defaultParams (t, s.p.data()); return s; };
    std::string err = c.setGraph (manyTracksGraph (e, nTracks, sr));
    if (! err.empty()) { std::printf ("TRACKS setGraph refused: %s\n", err.c_str()); return; }
    int heavyFail = 0, insertFail = 0;
    for (int t = 0; t < nTracks; ++t)
    {
        char id[8]; std::snprintf (id, sizeof id, "t%d", t);
        if (! c.setInsert (id, 0, fx (FxType::Eq)).empty()) ++insertFail;
        if (! c.setInsert (id, 1, fx (FxType::Compressor)).empty()) ++insertFail;
        if (t < 8 && ! c.setInsert (id, 2, fx (FxType::Reverb)).empty()) ++heavyFail;
    }
    c.play();
    pacer.lock (e);
    std::atomic<int> phase { 0 };
    std::atomic<bool> stopC { false };
    std::atomic<long> edits { 0 }, swaps { 0 }, seeks { 0 }, editFail { 0 };
    std::thread ctl ([&] {
        int i = 0; int tick = 0;
        while (! stopC)
        {
            std::this_thread::sleep_for (std::chrono::milliseconds (100)); ++tick;
            const int ph = phase.load();
            if (ph == 1)
            {
                char id[8]; std::snprintf (id, sizeof id, "t%d", (i * 7) % nTracks);
                InsertSpec s = (i & 1) ? fx (FxType::LowPass) : InsertSpec {};
                const std::string er = c.setInsert (id, 3, s);
                if (! er.empty()) { if (++editFail == 1) std::printf ("TRACKSREFUSED first: setInsert %s: %s\n", id, er.c_str()); } else ++edits;
                ++i;
                if (tick % 20 == 0)
                {
                    const int n2 = ((tick / 20) & 1) ? std::max (2, nTracks - 4) : nTracks;
                    const std::string eg = c.setGraph (manyTracksGraph (e, n2, sr));
                    if (! eg.empty()) { ++editFail; std::printf ("TRACKSREFUSED setGraph(%d): %s\n", n2, eg.c_str()); } else ++swaps;
                }
            }
            else if (ph == 2)
            {
                if (tick % 50 == 0) c.setLoop (0, 48000 * 5, true);
                const std::string el = c.locate ((int64_t) ((i * 48271) % (48000 * 5)));
                if (! el.empty()) { if (++editFail == 1) std::printf ("TRACKSREFUSED first: locate: %s\n", el.c_str()); } else ++seeks;
                ++i;
            }
        }
    });
    std::vector<float> l ((size_t) bs), r ((size_t) bs);
    const double period = (double) bs / sr;
    const long long total = (long long) (seconds * sr / bs);
    long long misses[3] = { 0, 0, 0 };
    const auto spin = spinMargin (period);
    std::printf ("TRACKSPACER spin margin %lld us\n", (long long) std::chrono::duration_cast<std::chrono::microseconds> (spin).count());
    const double ramStart = workingSetMb(); double ramMax = ramStart;
    const auto start = std::chrono::steady_clock::now();
    for (long long k = 0; k < total; ++k)
    {
        const int ph = (int) std::min<long long> (2, k * 3 / std::max<long long> (1, total));
        if (ph != phase.load()) { phase.store (ph); if (ph == 2) c.setLoop (0, 48000 * 5, true); }
        if (k % (long long) (10.0 * sr / bs) == 0) ramMax = std::max (ramMax, workingSetMb());
        const auto due = start + std::chrono::duration_cast<std::chrono::steady_clock::duration> (std::chrono::duration<double> (period * (double) k));
        while (std::chrono::steady_clock::now() < due)
        {
            const auto left = due - std::chrono::steady_clock::now();
            if (left <= spin) continue;
#ifdef _WIN32
            if (hrTimer != nullptr)
            {
                LARGE_INTEGER dueTime; dueTime.QuadPart = -(std::chrono::duration_cast<std::chrono::nanoseconds> (left - spin).count() / 100);
                SetWaitableTimer (hrTimer, &dueTime, 0, nullptr, nullptr, FALSE);
                WaitForSingleObject (hrTimer, INFINITE);
                continue;
            }
#endif
            std::this_thread::sleep_for (std::chrono::milliseconds (1));
        }
        e.render (l.data(), r.data(), bs);
        const auto nextDue = start + std::chrono::duration_cast<std::chrono::steady_clock::duration> (std::chrono::duration<double> (period * (double) (k + 1)));
        if (std::chrono::steady_clock::now() > nextDue) ++misses[ph];
    }
    stopC = true; ctl.join();
    const auto s = e.stats();
    std::printf ("TRACKS %d tracks (%d sine + %d instrument stand-in, 8-voice), Eq+Compressor on all, Reverb on 8, %d frames @ 48 kHz, %d s (3 phases)\n",
                 nTracks, (nTracks + 1) / 2, nTracks / 2, bs, seconds);
    std::printf ("TRACKSRESULT misses steady %lld, dynamic %lld, seek %lld; callback overruns %llu; cpu avg %.2f%%, cpu peak %.2f%%; late commands %llu\n",
                 misses[0], misses[1], misses[2], (unsigned long long) s.overruns, s.cpuAvg * 100.0, s.cpuPeak * 100.0, (unsigned long long) s.lateCommands);
    std::printf ("TRACKSEDITS insert edits %ld, graph swaps %ld, seeks %ld, refused edits %ld, initial insert refusals %d (reverb %d)\n",
                 edits.load(), swaps.load(), seeks.load(), editFail.load(), insertFail, heavyFail);
    std::printf ("TRACKSRAM working set start %.1f MB, max %.1f MB, end %.1f MB\n", ramStart, std::max (ramMax, workingSetMb()), workingSetMb());
    printStalls ("TRACKSSTALL", e);
    const McStats mc = e.mcStats(); // DAW-MC2 (trailing option workers=N)
    std::printf ("TRACKSMC workers %d, parallel runs %llu, nodes audio %llu / workers %llu, mean join %.1f us, worst join %.1f us\n", mc.workers,
                 (unsigned long long) mc.runs, (unsigned long long) mc.nodesAudio, (unsigned long long) mc.nodesWorkers,
                 mc.runs > 0 ? (double) mc.joinNs / (double) mc.runs / 1000.0 : 0.0, (double) mc.worstJoinNs / 1000.0);
#ifdef _WIN32
    if (hrTimer != nullptr) CloseHandle (hrTimer);
#endif
}

// QB-seek-loop-soak-gap: loop-boundary sample accuracy plus a paced loop/seek soak.
// Accuracy (unpaced, `seconds` of audio time): clicks on the first and last sample of the loop region and one in the middle must
// reappear at exactly the expected output sample every pass, at the given block size.
// Paced: half the time plain loop playback, half the time loop plus a locate every 20 ms from a control thread; misses are
// counted per phase against the device period (same pacing and stall attribution as the other soaks).
static void seekLoopSoak (int seconds, int bs, bool rtSetup = true)
{
    const double sr = 48000.0;
    const int64_t L0 = 2000, L1 = 2000 + 48000 * 5 - 123; // odd length: boundaries never align with any block size
    {
        Engine e; e.setSampleRate (sr);
        Controller c (e);
        GraphSpec g;
        g.tracks.push_back (track ("k", 1.0f, 0.0f, { click (L0, 0.9f), click (L0 + 777, 0.5f), click (L1 - 1, 0.7f) }));
        CHECK (c.setGraph (g).empty(), "seekloop setGraph");
        CHECK (c.setLoop (L0, L1, true).empty(), "seekloop setLoop");
        CHECK (c.locate (L0).empty() && c.play().empty(), "seekloop locate to loop start, play");
        const int64_t total = (int64_t) (seconds * sr), len = L1 - L0;
        std::vector<float> l ((size_t) bs), r ((size_t) bs);
        long long bad = 0, clicks = 0;
        for (int64_t f = 0; f < total; f += bs)
        {
            const int n = (int) std::min<int64_t> (bs, total - f);
            { RtGuard guard; e.render (l.data(), r.data(), n); }
            for (int i = 0; i < n; ++i)
            {
                const int64_t rel = (f + i) % len;
                const bool expect = rel == 0 || rel == 777 || rel == len - 1;
                const bool got = std::abs (l[(size_t) i]) + std::abs (r[(size_t) i]) > 1e-6f;
                if (expect) ++clicks;
                if (expect != got) { if (++bad <= 6) std::printf ("SEEKLOOPBAD output sample %lld (loop offset %lld): expected %s, got %s (l %g)\n", (long long) (f + i), (long long) rel, expect ? "click" : "silence", got ? "signal" : "silence", (double) l[(size_t) i]); }
            }
        }
        std::printf ("SEEKLOOPACC %d frames: %d s audio, %lld loop clicks expected, wrong samples %lld\n", bs, seconds, clicks, bad);
        CHECK (bad == 0, "loop boundary sample-accurate");
    }
    PacerRt pacer (rtSetup);
#ifdef _WIN32
    HANDLE hrTimer = CreateWaitableTimerExW (nullptr, nullptr, 0x00000002, TIMER_ALL_ACCESS);
#else
    void* hrTimer = nullptr;
#endif
    Engine e (true); e.setSampleRate (sr); e.setDriven (true);
    Controller c (e);
    std::string err = c.setGraph (manyTracksGraph (e, 16, sr));
    if (! err.empty()) { std::printf ("SEEKLOOP setGraph refused: %s\n", err.c_str()); return; }
    c.setLoop (0, 48000 * 5, true); c.play();
    pacer.lock (e);
    std::atomic<int> phase { 0 };
    std::atomic<bool> stopC { false };
    std::atomic<long> seeks { 0 }, refused { 0 };
    std::thread ctl ([&] {
        int i = 0;
        while (! stopC)
        {
            std::this_thread::sleep_for (std::chrono::milliseconds (20));
            if (phase.load() != 1) continue;
            const std::string el = c.locate ((int64_t) (((long long) i * 48271) % (48000 * 5)));
            if (! el.empty()) { if (++refused == 1) std::printf ("SEEKLOOPREFUSED first: locate: %s\n", el.c_str()); } else ++seeks;
            ++i;
        }
    });
    std::vector<float> l ((size_t) bs), r ((size_t) bs);
    const double period = (double) bs / sr;
    const long long total = (long long) (seconds * sr / bs);
    long long misses[2] = { 0, 0 };
    const auto spin = spinMargin (period);
    const auto start = std::chrono::steady_clock::now();
    for (long long k = 0; k < total; ++k)
    {
        const int ph = k * 2 >= total ? 1 : 0;
        if (ph != phase.load()) phase.store (ph);
        const auto due = start + std::chrono::duration_cast<std::chrono::steady_clock::duration> (std::chrono::duration<double> (period * (double) k));
        while (std::chrono::steady_clock::now() < due)
        {
            const auto left = due - std::chrono::steady_clock::now();
            if (left <= spin) continue;
#ifdef _WIN32
            if (hrTimer != nullptr)
            {
                LARGE_INTEGER dueTime; dueTime.QuadPart = -(std::chrono::duration_cast<std::chrono::nanoseconds> (left - spin).count() / 100);
                SetWaitableTimer (hrTimer, &dueTime, 0, nullptr, nullptr, FALSE);
                WaitForSingleObject (hrTimer, INFINITE);
                continue;
            }
#endif
            std::this_thread::sleep_for (std::chrono::milliseconds (1));
        }
        e.render (l.data(), r.data(), bs);
        const auto nextDue = start + std::chrono::duration_cast<std::chrono::steady_clock::duration> (std::chrono::duration<double> (period * (double) (k + 1)));
        if (std::chrono::steady_clock::now() > nextDue) ++misses[ph];
        if (k % (long long) (60.0 * sr / bs) == 0) std::printf ("SEEKLOOPPROGRESS %d frames: %lld s, misses %lld/%lld\n", bs, (long long) (k * bs / sr), misses[0], misses[1]);
    }
    stopC = true; ctl.join();
    const auto s = e.stats();
    std::printf ("SEEKLOOPRESULT %d frames: %d s (loop 5 s, then loop + locate every 20 ms): misses loop %lld, seek %lld; seeks %ld, refused %ld; callback overruns %llu; cpu avg %.2f%%, cpu peak %.2f%%; late commands %llu\n",
                 bs, seconds, misses[0], misses[1], seeks.load(), refused.load(), (unsigned long long) s.overruns, s.cpuAvg * 100.0, s.cpuPeak * 100.0, (unsigned long long) s.lateCommands);
    printStalls ("SEEKLOOPSTALL", e);
#ifdef _WIN32
    if (hrTimer != nullptr) CloseHandle (hrTimer);
#endif
}

// ARCH-1: the position report from the audio thread. One writer publishing (n, 1000n, n odd) as fast as it can while a reader
// reads: every successful read must be a consistent triple, and the writer must never be slowed by the reader (no lock, no wait).
static void testClockSnap()
{
    std::printf ("clock snapshot: consistent triples, writer never waits\n");
    ClockSnap snap;
    int64_t p = 0, t = 0; bool pl = false;
    CHECK (! snap.read (p, t, pl), "nothing published yet");
    std::atomic<bool> stop { false };
    std::atomic<long> published { 0 };
    const long before = gAllocs.load();
    std::thread writer ([&] { RtGuard guard; for (int64_t n = 1; ! stop.load(); ++n) { snap.publish (n, n * 1000, (n & 1) != 0); published.store ((long) n); } });
    long good = 0, torn = 0;
    const auto until = std::chrono::steady_clock::now() + std::chrono::milliseconds (400);
    while (std::chrono::steady_clock::now() < until)
        if (snap.read (p, t, pl))
        {
            if (t == p * 1000 && pl == ((p & 1) != 0)) ++good; else ++torn;
        }
    stop = true;
    writer.join();
    CHECK (torn == 0, "no torn read (position, time and flag always from the same publish)");
    CHECK (good > 1000, "the reader got many consistent snapshots");
    CHECK (published.load() > 100000, "the writer ran freely while being read (no waiting)");
    CHECK (gAllocs.load() == before, "publish and read allocate nothing");
    CHECK (snap.read (p, t, pl) && t == p * 1000, "final snapshot consistent");
}

static void testStopSupersedesFuturePlay()
{
    std::printf ("immediate stop cancels older scheduled starts; later play and timed stop survive\n");
    for (int bs : kSizes)
    {
        Engine e; Controller c (e);
        GraphSpec g; g.tracks.push_back (track ("a", 1.0f, 0.0f, { dc (0, 20000, 0.1f) }));
        c.setGraph (g);
        c.play (960);
        renderAll (e, 64, 64); // Start is already in the RT pending list.
        c.stop();
        const long before = gAllocs.load();
        auto o = renderAll (e, 2048, bs);
        CHECK (! e.stats().playing, "stop must not be undone by the pending Play");
        CHECK (std::all_of (o.l.begin(), o.l.end(), [] (float v) { return v == 0.0f; }), "no sound after cancelled start");
        CHECK (gAllocs.load() == before, "superseding Play allocates nothing on RT");
        c.play(); renderAll (e, 64, 64);
        CHECK (e.stats().playing, "a later explicit Play remains valid");
        c.stop(); c.play(); renderAll (e, 64, 64);
        CHECK (e.stats().playing, "FIFO stop then play in one drain preserves later Play");
        c.stop(); renderAll (e, 64, 64);
        const auto now = e.stats().clock;
        c.play (now + 960); c.stop (now + 480);
        renderAll (e, 2048, bs);
        CHECK (e.stats().playing, "timed Stop preserves an intentionally later timed Play");
    }
}

// ---- DAW-CARRY-2b: buses, aux returns, pre/post sends, polarity, folder gain; cycles refused before the audio thread ----
static bool closeTo (float a, float b) { return std::abs (a - b) < 1.0e-5f; }

// Renders 1024 frames from sample 0 and returns the L/R pair at frame 700 (all sources are constant DC, so every frame agrees).
static bool routedLevels (const GraphSpec& g, float& l, float& r, std::string* err = nullptr)
{
    Engine e; e.setSampleRate (48000.0);
    Controller c (e);
    const std::string s = c.setGraph (g);
    if (err != nullptr) *err = s;
    if (! s.empty()) return false;
    c.play (0);
    Out o = renderAll (e, 1024, 256);
    l = o.l[700]; r = o.r[700];
    return true;
}

static void testRouting()
{
    std::printf ("routing: bus, aux return, pre/post send, polarity, folder gain, cycles\n");
    const float c0 = 0.5f * 0.70710678f; // a centred DC 0.5 source after the constant-power pan
    float l = 0, r = 0;
    auto src = [] (const char* id, float gain) { return track (id, gain, 0.0f, { dc (0, 100000, 0.5f) }); };

    { // track -> bus -> master
        GraphSpec g; auto a = src ("a", 1.0f); a.outTo = "bus"; g.tracks.push_back (a); g.tracks.push_back (track ("bus", 0.5f, 0.0f, {}));
        CHECK (routedLevels (g, l, r), "bus graph");
        CHECK (closeTo (l, c0 * 0.5f) && closeTo (r, c0 * 0.5f), "track -> bus(0.5) -> master");
    }
    { // pre-fader send: independent of the fader (track fader 0.5, send 0.5, aux unity), plus the direct path
        GraphSpec g; auto a = src ("a", 0.5f); a.sends.push_back ({ "aux", 0.5f, false }); g.tracks.push_back (a); g.tracks.push_back (track ("aux", 1.0f, 0.0f, {}));
        CHECK (routedLevels (g, l, r), "pre send graph");
        CHECK (closeTo (l, c0 * 0.5f + c0 * 0.5f) && closeTo (r, l), "pre send: direct 0.5 + tap 0.5 of the unfadered signal");
    }
    { // post-fader send follows the fader
        GraphSpec g; auto a = src ("a", 0.5f); a.sends.push_back ({ "aux", 0.5f, true }); g.tracks.push_back (a); g.tracks.push_back (track ("aux", 1.0f, 0.0f, {}));
        CHECK (routedLevels (g, l, r), "post send graph");
        CHECK (closeTo (l, c0 * 0.5f + c0 * 0.25f), "post send: direct 0.5 + tap 0.5 x 0.5");
    }
    { // output to the aux only (no direct path) through a muted source: silent; a muted source's pre send is silent too
        GraphSpec g; auto a = track ("a", 1.0f, 0.0f, { dc (0, 100000, 0.5f) }, true); a.sends.push_back ({ "aux", 1.0f, false }); g.tracks.push_back (a); g.tracks.push_back (track ("aux", 1.0f, 0.0f, {}));
        CHECK (routedLevels (g, l, r) && closeTo (l, 0.0f) && closeTo (r, 0.0f), "muted source: neither direct nor pre send is audible");
    }
    { // polarity
        GraphSpec g; auto a = src ("a", 1.0f); a.invert = true; g.tracks.push_back (a);
        CHECK (routedLevels (g, l, r) && closeTo (l, -c0) && closeTo (r, -c0), "inverted polarity");
    }
    { // polarity cancels against a normal copy through a bus
        GraphSpec g; auto a = src ("a", 1.0f); a.outTo = "bus"; auto b = src ("b", 1.0f); b.outTo = "bus"; b.invert = true;
        g.tracks.push_back (a); g.tracks.push_back (b); g.tracks.push_back (track ("bus", 1.0f, 0.0f, {}));
        CHECK (routedLevels (g, l, r) && closeTo (l, 0.0f) && closeTo (r, 0.0f), "a + inverted b cancel at the bus");
    }
    { // folder gain scales the child; a folder has no output of its own
        GraphSpec g; auto a = src ("a", 1.0f); a.folderGain = 0.5f; auto f = track ("folder", 1.0f, 0.0f, {}); f.noOutput = true;
        g.tracks.push_back (a); g.tracks.push_back (f);
        CHECK (routedLevels (g, l, r) && closeTo (l, c0 * 0.5f), "folder gain 0.5");
    }
    { // channels are not swapped or dropped: hard right through a bus
        GraphSpec g; auto a = track ("a", 1.0f, 1.0f, { dc (0, 100000, 0.5f) }); a.outTo = "bus"; g.tracks.push_back (a); g.tracks.push_back (track ("bus", 1.0f, 0.0f, {}));
        CHECK (routedLevels (g, l, r) && closeTo (l, 0.0f) && closeTo (r, 0.5f), "hard-right source stays right through a bus");
    }
    { // cycles, self loops, unknown targets and a wrong order are refused by setGraph; the running graph stays
        std::string err;
        GraphSpec g; auto a = src ("a", 1.0f); a.outTo = "b"; auto b = src ("b", 1.0f); b.outTo = "a"; g.tracks.push_back (a); g.tracks.push_back (b);
        CHECK (! routedLevels (g, l, r, &err) && ! err.empty(), "output cycle refused");
        GraphSpec s1; auto x = src ("x", 1.0f); x.sends.push_back ({ "x", 1.0f, false }); s1.tracks.push_back (x);
        CHECK (! routedLevels (s1, l, r, &err) && ! err.empty(), "send to itself refused");
        GraphSpec s2; auto y = src ("y", 1.0f); y.outTo = "nowhere"; s2.tracks.push_back (y);
        CHECK (! routedLevels (s2, l, r, &err) && ! err.empty(), "unknown output target refused");
        GraphSpec s3; auto p = src ("p", 1.0f); p.outTo = "q"; s3.tracks.push_back (track ("q", 1.0f, 0.0f, {})); s3.tracks.push_back (p);
        CHECK (! routedLevels (s3, l, r, &err) && ! err.empty(), "target before its source (not in mix order) refused");
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (fixtureGraph()).empty(), "good graph");
        const auto swapsBefore = e.stats().swaps;
        CHECK (! c.setGraph (g).empty(), "cycle refused on a live controller");
        CHECK (e.stats().swaps == swapsBefore, "refused graph never reached the engine");
    }
    { // no allocation while rendering a routed graph, with a swap crossfade
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        GraphSpec g; auto a = src ("a", 1.0f); a.outTo = "bus"; a.sends.push_back ({ "aux", 0.3f, true }); g.tracks.push_back (a);
        g.tracks.push_back (track ("bus", 1.0f, 0.0f, {})); g.tracks.push_back (track ("aux", 1.0f, 0.0f, {}));
        c.setGraph (g); c.play (0);
        const long before = gAllocs.load();
        renderAll (e, 4096, 128, [&] (int f) { if (f == 1024) c.setGraph (g); });
        CHECK (gAllocs.load() == before, "routed render allocates nothing on the audio thread");
    }
}

// DAW-CARRY-2b cp2: the offline render and the real-time engine agree on a routed fixture (bus, aux, pre/post send, polarity).
static void testRoutingOfflineParity()
{
    std::printf("routing: offline render equals the real-time engine on a routed fixture\n");
    GraphSpec g;
    g.master = 0.9f;
    auto a = track ("a", 0.8f, -0.5f, { sine (0, 30000, 440.0f, 0.5f) }); a.outTo = "bus"; a.sends.push_back ({ "aux", 0.4f, false });
    auto b = track ("b", 0.6f, 0.3f, { sine (2000, 30000, 330.0f, 0.4f) }); b.outTo = "bus"; b.invert = true; b.sends.push_back ({ "aux", 0.25f, true });
    auto c = track ("c", 1.0f, 0.0f, { sine (0, 30000, 1000.0f, 0.2f) }); c.folderGain = 0.5f;
    g.tracks.push_back (a); g.tracks.push_back (b); g.tracks.push_back (c);
    g.tracks.push_back (track ("bus", 0.7f, 0.0f, {})); g.tracks.push_back (track ("aux", 0.9f, 0.0f, {}));
    const int frames = 24000;

    Engine e; e.setSampleRate (48000.0); Controller ctl (e);
    CHECK (ctl.setGraph (g).empty(), "routed fixture accepted");
    ctl.play (0);
    const Out rt = renderAll (e, frames, 256);
    float peak = 0.0f;
    for (float v : rt.l) peak = std::max (peak, std::fabs (v));
    CHECK (peak > 0.05f, "fixture is audible");

    OfflineSpec o; o.sampleRate = 48000; o.start = 0; o.length = frames; o.bitDepth = 32;
    OfflineRender off;
    ClipStore store;
    CHECK (off.begin (g, &store, o).empty(), "offline render starts");
    std::vector<uint8_t> bytes;
    while (! off.done()) CHECK (off.pull (frames, bytes) > 0, "offline pull");
    CHECK (bytes.size() == (size_t) frames * 8, "offline byte count");
    bool exact = bytes.size() == (size_t) frames * 8;
    for (int i = 0; exact && i < frames; ++i)
    {
        float l, r;
        std::memcpy (&l, bytes.data() + (size_t) i * 8, 4);
        std::memcpy (&r, bytes.data() + (size_t) i * 8 + 4, 4);
        if (l != rt.l[(size_t) i] || r != rt.r[(size_t) i]) exact = false;
    }
    CHECK (exact, "offline 32-bit samples equal the real-time engine, sample for sample");
    off.end();
}

// 3589a: built-in chains carried by the graph (GraphSpec::chains, what Main's parseGraph sets for every protocol graph).
static InsertSpec chainFx (mmdsp::FxType t, float mix = 1.0f)
{
    InsertSpec s; s.type = (uint8_t) t; s.mix = mix; mmdsp::defaultParams (t, s.p.data()); return s;
}
static int firstNonZero (const std::vector<float>& v)
{
    for (size_t i = 0; i < v.size(); ++i) if (v[i] != 0.0f) return (int) i;
    return -1;
}
static std::vector<float> offlineFloats (const GraphSpec& g, int frames, int64_t* preRoll = nullptr)
{
    OfflineSpec o; o.sampleRate = 48000; o.start = 0; o.length = frames; o.bitDepth = 32;
    OfflineRender off;
    ClipStore store;
    std::vector<float> lr;
    if (! off.begin (g, &store, o).empty()) return lr;
    std::vector<uint8_t> bytes;
    while (! off.done()) if (off.pull (frames, bytes) <= 0) break;
    if (preRoll != nullptr) *preRoll = off.preRollFrames();
    lr.resize (bytes.size() / 4);
    if (! bytes.empty()) std::memcpy (lr.data(), bytes.data(), bytes.size());
    off.end();
    return lr; // interleaved L R
}

// A 3-track song with EQ, compressor, limiter, delay and reverb on tracks and master. The offline render equals the real-time
// engine sample for sample (after the PDC pre-roll the export drops) at 64/128/512-frame callbacks; the chains are audible.
static void testGraphChainsNull()
{
    std::printf ("graph chains: 3-track song with EQ/compressor/limiter/delay/reverb, offline == real-time at 64/128/512\n");
    using mmdsp::FxType;
    GraphSpec g;
    g.chains = true;
    g.master = 0.9f;
    auto a = track ("a", 0.8f, -0.4f, { sine (0, 40000, 220.0f, 0.5f), click (9000, 0.8f) });
    a.inserts = { chainFx (FxType::Eq), chainFx (FxType::Compressor) };
    a.inserts[0].p[1] = 6.0f;                                 // band 1 +6 dB
    a.inserts[1].p[0] = -30.0f; a.inserts[1].p[1] = 4.0f;     // clearly non-linear
    auto b = track ("b", 0.7f, 0.3f, { sine (2000, 36000, 440.0f, 0.4f) });
    b.inserts = { chainFx (FxType::Delay, 0.4f), chainFx (FxType::Limiter) };
    b.inserts[1].p[0] = -12.0f;                               // ceiling -12 dBFS: limits
    auto c = track ("c", 1.0f, 0.0f, { click (500, 0.9f), sine (10000, 20000, 880.0f, 0.3f) });
    c.inserts = { InsertSpec {}, chainFx (FxType::Reverb, 0.35f) }; // an empty position before the reverb
    g.tracks = { a, b, c };
    g.masterInserts = { chainFx (FxType::Eq), chainFx (FxType::Compressor), chainFx (FxType::Limiter) };
    const int frames = 48000;
    const int lat = mmdsp::limiterLook (48000.0);

    int64_t pre = -1;
    const auto off = offlineFloats (g, frames, &pre);
    CHECK (off.size() == (size_t) frames * 2, "offline render of the chain fixture");
    // 3589aa: the master limiter's look-ahead is dropped too (PDC total + master chain latency)
    CHECK (pre == 2 * lat, "offline pre-roll = the limited track's look-ahead (PDC total) + the master limiter's look-ahead");
    GraphSpec dry = g;
    for (auto& t : dry.tracks) t.inserts.clear();
    dry.masterInserts.clear();
    const auto plain = offlineFloats (dry, frames);
    double chainEffect = 0.0;
    for (size_t i = 0; i < off.size() && i < plain.size(); ++i) chainEffect = std::max (chainEffect, (double) std::fabs (off[i] - plain[i]));
    CHECK (chainEffect > 0.01, "the chains are audible in the export (differs from the same graph without inserts)");

    for (int block : { 64, 128, 512 })
    {
        Engine e; e.setSampleRate (48000.0); Controller ctl (e);
        CHECK (ctl.setGraph (g).empty(), "chain graph accepted");
        CHECK (ctl.pdcTotal() == lat, "PDC planned from the graph's own chain");
        CHECK (ctl.masterLatency() == lat && ctl.outputLatency() == pre, "live reports PDC + master look-ahead = the export's pre-roll");
        ctl.play (0);
        gAllocs.store (0);
        gWorkerGuard.store (true);
        const Out rt = renderAll (e, frames + (int) pre, block);
        gWorkerGuard.store (false);
        CHECK (gAllocs.load() == 0, "no allocation while rendering graph chains");
        double maxd = 0.0;
        bool exact = off.size() == (size_t) frames * 2;
        for (int i = 0; exact && i < frames; ++i)
        {
            const float l = rt.l[(size_t) (i + pre)], r = rt.r[(size_t) (i + pre)];
            maxd = std::max ({ maxd, (double) std::fabs (l - off[(size_t) i * 2]), (double) std::fabs (r - off[(size_t) i * 2 + 1]) });
        }
        exact = exact && maxd == 0.0;
        std::printf ("    block %d: offline vs real-time max |diff| %.3g\n", block, maxd);
        CHECK (exact, "offline 32-bit samples equal the real-time engine (after the PDC pre-roll)");
    }
}

// R12b-strip-sidechain-routing: a voice track keys the compressor of a music track. Voice hard left, music hard right, so the
// right channel is the music alone. `limOnVoice`: a limiter on the voice (source latency); `limBeforeComp`: a limiter before
// the keyed compressor (the key must line up with the compressor's delayed input). `keyed` false = no key edge.
static GraphSpec sidechainGraph (bool keyed, bool limOnVoice = false, bool limBeforeComp = false)
{
    using mmdsp::FxType;
    GraphSpec g;
    g.chains = true;
    auto voice = track ("voice", 1.0f, -1.0f, { sine (24000, 48000, 300.0f, 0.5f) });
    if (limOnVoice) voice.inserts = { chainFx (FxType::Limiter) };
    auto pad = track ("pad", 0.0f, -1.0f, { sine (0, 96000, 150.0f, 0.1f) }); // same level as the voice: parallel work; left only
    auto music = track ("music", 1.0f, 1.0f, { sine (0, 96000, 1000.0f, 0.02f) }); // -34 dBFS: below the threshold on its own
    auto comp = chainFx (FxType::Compressor);
    comp.p[0] = -30.0f; comp.p[1] = 8.0f; comp.p[6] = 1.0f; // threshold, ratio, key source external
    if (keyed) comp.key = 0;
    music.inserts = limBeforeComp ? std::vector<InsertSpec> { chainFx (FxType::Limiter), comp } : std::vector<InsertSpec> { comp };
    g.tracks = { voice, pad, music };
    return g;
}
static double rmsR (const Out& o, int from, int to)
{
    double s = 0.0;
    for (int i = from; i < to; ++i) s += (double) o.r[(size_t) i] * o.r[(size_t) i];
    return std::sqrt (s / std::max (1, to - from));
}
static Out keyRender (const GraphSpec& g, int frames, int block, int workers, bool* noAlloc = nullptr)
{
    Engine e; e.setSampleRate (48000.0);
    if (workers > 0) e.setWorkerHost (std::make_unique<GraphWorkers> (e, workers, false));
    Controller ctl (e);
    CHECK (ctl.setGraph (g).empty(), "keyed graph accepted");
    ctl.play (0);
    gAllocs.store (0);
    gWorkerGuard.store (true);
    Out o = renderAll (e, frames, block);
    gWorkerGuard.store (false);
    if (noAlloc != nullptr) *noAlloc = gAllocs.load() == 0;
    return o;
}

static void testSidechainKey()
{
    std::printf ("sidechain key: voice ducks the music compressor, serial == multicore, 64 == 4096 blocks, PDC aligned, offline == real-time\n");
    const int frames = 72000;
    const GraphSpec g = sidechainGraph (true);
    bool noAlloc = false;
    const Out ref = keyRender (g, frames, 64, 0, &noAlloc);
    CHECK (noAlloc, "no allocation while rendering a keyed graph");
    const double before = rmsR (ref, 6000, 18000), after = rmsR (ref, 36000, 48000);
    const double duck = 20.0 * std::log10 (before / std::max (after, 1e-12));
    std::printf ("    music %.2f dB before the voice, %.2f dB under it: ducked %.2f dB\n", 20.0 * std::log10 (before), 20.0 * std::log10 (after), duck);
    CHECK (duck > 12.0 && duck < 30.0, "the voice ducks the music by the expected amount (threshold -30, ratio 8, key -6 dBFS peak)");
    const Out unkeyed = keyRender (sidechainGraph (false), frames, 64, 0);
    const double flat = 20.0 * std::log10 (rmsR (unkeyed, 6000, 18000) / std::max (rmsR (unkeyed, 36000, 48000), 1e-12));
    CHECK (std::fabs (flat) < 0.5, "without a key edge (source deleted) the compressor keys from its own quiet input: no ducking");
    CHECK (same (keyRender (g, frames, 4096, 0), ref), "4096-frame blocks give the same output as 64 (the key acts on the same block)");
    for (int w : { 1, 3 })
    {
        bool na = false;
        CHECK (same (keyRender (g, frames, 64, w, &na), ref), "multicore output identical to serial");
        CHECK (na, "no allocation on the audio thread or a worker with keys");
        CHECK (same (keyRender (g, frames, 4096, w), ref), "multicore 4096-frame blocks identical to serial");
    }

    // PDC: latency on the source delays the keyed track; latency before the keyed position delays the key. In both cases the
    // music channel is the plain keyed result shifted by the look-ahead, sample for sample.
    const int lat = mmdsp::limiterLook (48000.0);
    for (int mode = 0; mode < 2; ++mode)
    {
        const GraphSpec gl = sidechainGraph (true, mode == 0, mode == 1);
        Engine e; e.setSampleRate (48000.0); Controller ctl (e);
        CHECK (ctl.setGraph (gl).empty(), "latency keyed graph accepted");
        CHECK (ctl.pdcTotal() == lat, "PDC total = the limiter look-ahead");
        for (int w : { 0, 3 })
        {
            const Out o = keyRender (gl, frames, 64, w);
            double maxd = 0.0;
            for (int i = 0; i + lat < frames; ++i) maxd = std::max (maxd, (double) std::fabs (o.r[(size_t) (i + lat)] - ref.r[(size_t) i]));
            double off1 = 0.0;
            for (int i = 0; i + lat + 1 < frames; ++i) off1 = std::max (off1, (double) std::fabs (o.r[(size_t) (i + lat + 1)] - ref.r[(size_t) i]));
            std::printf ("    %s, %d workers: music vs plain keyed shifted by %d: max |diff| %.3g (one sample off: %.3g)\n",
                         mode == 0 ? "limiter on the source" : "limiter before the keyed compressor", w, lat, maxd, off1);
            CHECK (maxd <= 1e-6 && off1 > 1e-4, "key aligned within 0 samples under PDC");
        }
    }

    // Offline export of the keyed graph equals the real-time render.
    int64_t pre = -1;
    const auto off = offlineFloats (g, frames, &pre);
    double maxd = off.size() == (size_t) frames * 2 ? 0.0 : 1.0;
    for (int i = 0; maxd == 0.0 && i < frames; ++i)
        maxd = std::max ({ maxd, (double) std::fabs (ref.l[(size_t) i] - off[(size_t) i * 2]), (double) std::fabs (ref.r[(size_t) i] - off[(size_t) i * 2 + 1]) });
    CHECK (pre == 0 && maxd == 0.0, "mix export of a keyed project nulls against the real-time render");

    // Graph swap while keyed (same edge, the pad fader moves). A cut swap isolates the key: the compressor keeps its state and
    // its key (no reset), so the music channel goes on sample for sample as without the swap. (A live swap crossfades from the
    // dry outgoing graph, the same for every chain; that is not a key property.)
    {
        Engine e; e.setSampleRate (48000.0); Controller ctl (e);
        CHECK (ctl.setGraph (g).empty(), "keyed graph");
        ctl.play (0);
        GraphSpec g2 = g;
        g2.tracks[1].gain = 0.5f;
        const Out o = renderAll (e, frames, 64, [&] (int f) { if (f == 40000) CHECK (ctl.setGraph (g2, 40000, true).empty(), "swap while keyed"); });
        double maxd = 0.0;
        for (int i = 0; i < frames; ++i) maxd = std::max (maxd, (double) std::fabs (o.r[(size_t) i] - ref.r[(size_t) i]));
        std::printf ("    swap with the same key edge: music vs no swap max |diff| %.3g\n", maxd);
        CHECK (maxd == 0.0, "a graph swap with the same key edge keeps the compressor state and key (no reset)");
    }
    // Validation: a key from the same or a later track, or on another kind, is refused.
    {
        Engine e; e.setSampleRate (48000.0); Controller ctl (e);
        GraphSpec bad = g; bad.tracks[2].inserts[0].key = 2;
        CHECK (ctl.setGraph (bad) == "routing cycle or tracks not in mix order", "self key refused");
        bad.tracks[2].inserts[0].key = 0; bad.tracks[2].inserts[0].type = (uint8_t) mmdsp::FxType::Eq;
        CHECK (ctl.setGraph (bad) == "bad key input", "key on an EQ refused");
    }
}

// EP-2 audio follower: kick-like bursts on track 0 (hard left) duck a steady pad on track 2 (hard right) through a follower on
// the pad's volume (depth -1). Track 1 is a quiet left-only filler whose fader the swap test moves. Right channel = pad alone.
static GraphSpec followerGraph (bool follow, int curve = 0)
{
    GraphSpec g;
    std::vector<Clip> bursts;
    for (int64_t s = 12000; s < 96000; s += 24000) bursts.push_back (sine (s, 2400, 100.0f, 0.8f));
    auto kick = track ("kick", 1.0f, -1.0f, bursts);
    auto fill = track ("fill", 0.2f, -1.0f, { sine (0, 96000, 220.0f, 0.1f) });
    auto pad = track ("pad", 1.0f, 1.0f, { sine (0, 96000, 1000.0f, 0.1f) });
    if (follow)
    {
        TrackSpec::FollowSpec f;
        f.from = 0; f.prop = 0; f.attack = 0.001f; f.release = 0.02f; f.depth = -1.0f; f.curve = (uint8_t) curve; f.lo = 0.0f; f.hi = 1.0f;
        pad.follow.push_back (f);
    }
    g.tracks = { kick, fill, pad };
    return g;
}
static double dbR (const Out& o, int from, int to) { return 20.0 * std::log10 (std::max (rmsR (o, from, to), 1e-12)); }

static void testFollower()
{
    std::printf ("audio follower: kick bursts duck the pad volume, blocks 64/128/333/480 identical, serial == multicore, offline == real-time\n");
    const int frames = 96000;
    const GraphSpec g = followerGraph (true);
    bool noAlloc = false;
    const Out ref = keyRender (g, frames, 64, 0, &noAlloc);
    CHECK (noAlloc, "no allocation while rendering a follower graph");
    const Out plain = keyRender (followerGraph (false), frames, 64, 0);
    // Burst 2 covers 36000..38400; the slew (256 samples) and the attack settle in its first ~400 samples.
    // Release 20 ms from -1.9 dBFS reaches -60 dBFS (out 0) about 9.6 k samples after the burst: measure from 50000 on.
    const double under = dbR (ref, 36800, 38200), between = dbR (ref, 50000, 59000);
    const double plainUnder = dbR (plain, 36800, 38200), plainBetween = dbR (plain, 50000, 59000);
    const double duck = plainUnder - under;
    std::printf ("    pad %.2f dB between bursts (no follower %.2f), %.2f dB under a burst: ducked %.2f dB\n", between, plainBetween, under, duck);
    CHECK (duck > 40.0, "the kick ducks the pad (peak -1.9 dBFS -> out 0.97, depth -1: volume pushed to the -60 dB floor)");
    CHECK (std::fabs (between - plainBetween) < 0.05, "between bursts the pad is back at its own level (release 20 ms)");
    // The duck starts after the burst starts (causal, at most one 32-sample cell plus the slew) and never before it.
    CHECK (std::fabs (dbR (ref, 35000, 35990) - dbR (plain, 35000, 35990)) < 0.05, "no duck before the burst (the follower never looks ahead)");
    for (int b : { 128, 333, 480 })
        CHECK (same (keyRender (g, frames, b, 0), ref), "block sizes 64/128/333/480 give bit-identical output");
    for (int w : { 1, 3 })
    {
        bool na = false;
        CHECK (same (keyRender (g, frames, 64, w, &na), ref), "multicore output identical to serial");
        CHECK (na, "no allocation on the audio thread or a worker with followers");
        CHECK (same (keyRender (g, frames, 333, w), ref), "multicore 333-frame blocks identical to serial");
    }
    // Curves change the shape, not the timing: exp (x^2) ducks less than linear for the same output (about out 0.5, -30 dBFS,
    // some 3.1 k samples into the release).
    {
        const Out ex = keyRender (followerGraph (true, 1), frames, 64, 0);
        const double tail = dbR (ref, 41300, 41700), tailExp = dbR (ex, 41300, 41700);
        std::printf ("    release tail 41300..41700: linear %.2f dB, exp %.2f dB\n", tail, tailExp);
        CHECK (tailExp > tail, "exp response ducks less on the release tail than linear");
    }

    // Offline export equals the real-time render.
    int64_t pre = -1;
    const auto off = offlineFloats (g, frames, &pre);
    double maxd = off.size() == (size_t) frames * 2 ? 0.0 : 1.0;
    for (int i = 0; maxd == 0.0 && i < frames; ++i)
        maxd = std::max ({ maxd, (double) std::fabs (ref.l[(size_t) i] - off[(size_t) i * 2]), (double) std::fabs (ref.r[(size_t) i] - off[(size_t) i * 2 + 1]) });
    std::printf ("    offline vs real-time max |diff| %.3g\n", maxd);
    CHECK (pre == 0 && maxd == 0.0, "mix export of a follower graph nulls against the real-time render");

    // Graph swap (cut) with the same follower edge while a burst ducks: the envelope is handed over, the pad goes on unchanged.
    {
        Engine e; e.setSampleRate (48000.0); Controller ctl (e);
        CHECK (ctl.setGraph (g).empty(), "follower graph");
        ctl.play (0);
        GraphSpec g2 = g;
        g2.tracks[1].gain = 0.5f;
        const Out o = renderAll (e, frames, 64, [&] (int f) { if (f == 37056) CHECK (ctl.setGraph (g2, 37056, true).empty(), "swap while following"); });
        double md = 0.0;
        for (int i = 0; i < frames; ++i) md = std::max (md, (double) std::fabs (o.r[(size_t) i] - ref.r[(size_t) i]));
        std::printf ("    cut swap during a burst: pad vs no swap max |diff| %.3g\n", md);
        CHECK (md == 0.0, "a graph swap with the same follower edge keeps the envelope (no reset, no gap)");
    }
    // Validation: a follower from the same or a later track, bad values and too many are refused.
    {
        Engine e; e.setSampleRate (48000.0); Controller ctl (e);
        GraphSpec bad = g; bad.tracks[2].follow[0].from = 2;
        CHECK (ctl.setGraph (bad) == "routing cycle or tracks not in mix order", "self follower refused");
        bad = g; bad.tracks[0].follow = g.tracks[2].follow;
        CHECK (ctl.setGraph (bad) == "routing cycle or tracks not in mix order", "follower from a later track refused");
        bad = g; bad.tracks[2].follow[0].lo = 0.8f; bad.tracks[2].follow[0].hi = 0.2f;
        CHECK (ctl.setGraph (bad) == "follower value out of range", "lo above hi refused");
        bad = g; bad.tracks[2].follow.assign ((size_t) kMaxFollowPerTrack + 1, g.tracks[2].follow[0]);
        CHECK (ctl.setGraph (bad) == "too many followers", "more than 8 followers on a track refused");
    }
}

// Protocol 34 follower targets on followerGraph: mode 0 = none, 1 = the pad's low pass cutoff (insertParam, 200 Hz, log
// 20..20000 Hz, depth +1: the kick opens the filter), 2 = the same low pass's dry/wet (insertMix, centre 0, depth +1: the kick
// fades the filter in), 3 = master volume (depth -1). The pad's 1 kHz tone is ~-110 dB through the closed 48 dB/oct filter.
// insert: 0 none, 1 the low pass fully wet, 2 the low pass fully dry.
static GraphSpec followerTargetGraph (int mode, int insert)
{
    GraphSpec g = followerGraph (false);
    g.chains = true;
    if (insert != 0)
    {
        InsertSpec s; s.type = (uint8_t) mmdsp::FxType::LowPass; s.mix = insert == 2 ? 0.0f : 1.0f;
        mmdsp::defaultParams (mmdsp::FxType::LowPass, s.p.data()); s.p[0] = 200.0f; s.p[1] = 48;
        g.tracks[2].inserts = { s };
    }
    TrackSpec::FollowSpec f;
    f.from = 0; f.attack = 0.001f; f.release = 0.02f; f.depth = mode == 3 ? -1.0f : 1.0f; f.lo = 0.0f; f.hi = 1.0f;
    if (mode == 1) { f.prop = 3; f.pos = 0; f.param = 0; f.nmin = 20.0f; f.nmax = 20000.0f; f.logScale = true; g.tracks[2].follow.push_back (f); }
    if (mode == 2) { f.prop = 2; f.pos = 0; g.tracks[2].follow.push_back (f); }
    if (mode == 3) { f.prop = 0; g.masterFollow.push_back (f); }
    return g;
}

static void testFollowerTargets()
{
    std::printf ("audio follower targets: filter cutoff / dry-wet / master volume, blocks 64/128/333/480 identical, serial == multicore, offline == real-time\n");
    const int frames = 96000;
    const char* names[] = { "", "low pass cutoff", "low pass dry/wet", "master volume" };
    for (int mode = 1; mode <= 3; ++mode)
    {
        const int insert = mode == 1 ? 1 : mode == 2 ? 2 : 0;
        const GraphSpec g = followerTargetGraph (mode, insert);
        bool noAlloc = false;
        const Out ref = keyRender (g, frames, 64, 0, &noAlloc);
        CHECK (noAlloc, "no allocation while rendering a follower-target graph");
        const Out plain = keyRender (followerTargetGraph (0, insert), frames, 64, 0);
        const double under = dbR (ref, 36800, 38200), between = dbR (ref, 50000, 59000);
        const double plainUnder = dbR (plain, 36800, 38200), plainBetween = dbR (plain, 50000, 59000);
        std::printf ("    %s: pad %.2f dB between bursts (no follower %.2f), %.2f dB under a burst (no follower %.2f)\n", names[mode], between, plainBetween, under, plainUnder);
        if (mode == 1) CHECK (under - plainUnder > 60.0, "the kick opens the closed low pass (the pad comes through under a burst)");
        // dry/wet: the kick peak (-1.9 dBFS) maps to out ~0.97, so ~3 % dry stays: about 30 dB, not the filter's full depth
        else CHECK (plainUnder - under > (mode == 2 ? 25.0 : 40.0), mode == 2 ? "the kick fades the closed low pass in (the pad is filtered away under a burst)" : "the kick ducks the master");
        CHECK (std::fabs (between - plainBetween) < 0.05, "between bursts the target is back at its own value");
        CHECK (std::fabs (dbR (ref, 35000, 35990) - dbR (plain, 35000, 35990)) < 0.05, "nothing moves before the burst (no look-ahead)");
        for (int b : { 128, 333, 480 })
            CHECK (same (keyRender (g, frames, b, 0), ref), "block sizes 64/128/333/480 give bit-identical output");
        for (int w : { 1, 3 })
        {
            bool na = false;
            CHECK (same (keyRender (g, frames, 64, w, &na), ref), "multicore output identical to serial");
            CHECK (na, "no allocation on the audio thread or a worker with follower targets");
            CHECK (same (keyRender (g, frames, 333, w), ref), "multicore 333-frame blocks identical to serial");
        }
        int64_t pre = -1;
        const auto off = offlineFloats (g, frames, &pre);
        double maxd = off.size() == (size_t) frames * 2 ? 0.0 : 1.0;
        for (int i = 0; maxd == 0.0 && i < frames; ++i)
            maxd = std::max ({ maxd, (double) std::fabs (ref.l[(size_t) i] - off[(size_t) i * 2]), (double) std::fabs (ref.r[(size_t) i] - off[(size_t) i * 2 + 1]) });
        std::printf ("    %s: offline vs real-time max |diff| %.3g\n", names[mode], maxd);
        CHECK (pre == 0 && maxd == 0.0, "mix export of a follower-target graph nulls against the real-time render");
        // Pad stem (stemsKey.ts): the kick plays key-only (no output), the filler is soloed away. The pad (right channel)
        // equals the full mix; the kick adds nothing to the stem.
        {
            GraphSpec st = g;
            st.tracks[0].noOutput = true;
            st.tracks[1].mute = true;
            const Out so = keyRender (st, frames, 64, 0);
            double md = 0.0, leak = 0.0;
            for (int i = 0; i < frames; ++i) { md = std::max (md, (double) std::fabs (so.r[(size_t) i] - ref.r[(size_t) i])); leak = std::max (leak, (double) std::fabs (so.l[(size_t) i])); }
            std::printf ("    %s: pad stem vs full mix max |diff| %.3g, kick leak on the left %.3g\n", names[mode], md, leak);
            CHECK (md == 0.0 && leak < 1e-6, "a stem with the follower source key-only moves its target exactly as the full mix");
        }
        // A cut swap during a burst hands the envelope over (same edge): no change.
        {
            Engine e; e.setSampleRate (48000.0); Controller ctl (e);
            CHECK (ctl.setGraph (g).empty(), "follower-target graph");
            ctl.play (0);
            GraphSpec g2 = g;
            g2.tracks[1].gain = 0.5f;
            const Out o = renderAll (e, frames, 64, [&] (int f) { if (f == 37056) CHECK (ctl.setGraph (g2, 37056, true).empty(), "swap while following"); });
            double md = 0.0;
            for (int i = 0; i < frames; ++i) md = std::max (md, (double) std::fabs (o.r[(size_t) i] - ref.r[(size_t) i]));
            std::printf ("    %s: cut swap during a burst max |diff| %.3g\n", names[mode], md);
            CHECK (md == 0.0, "a graph swap with the same follower-target edge keeps the envelope");
        }
    }
    // Validation of the new fields.
    {
        Engine e; e.setSampleRate (48000.0); Controller ctl (e);
        const GraphSpec g = followerTargetGraph (1, 1);
        GraphSpec bad = g; bad.tracks[2].follow[0].param = mmdsp::kParams;
        CHECK (ctl.setGraph (bad) == "bad follower", "parameter index out of range refused");
        bad = g; bad.tracks[2].follow[0].pos = mmdsp::kMaxInserts;
        CHECK (ctl.setGraph (bad) == "bad follower", "chain position out of range refused");
        bad = g; bad.tracks[2].follow[0].nmin = 0.0f;
        CHECK (ctl.setGraph (bad) == "follower value out of range", "log range from 0 refused");
        bad = g; bad.tracks[2].follow[0].nmax = 10.0f; bad.tracks[2].follow[0].nmin = 10.0f;
        CHECK (ctl.setGraph (bad) == "follower value out of range", "empty range refused");
        const GraphSpec m = followerTargetGraph (3, 0);
        bad = m; bad.masterFollow[0].prop = 1;
        CHECK (ctl.setGraph (bad) == "bad follower", "master pan follower refused (the master has no pan)");
        bad = m; bad.masterFollow[0].from = 3;
        CHECK (ctl.setGraph (bad) == "bad follower", "master follower from a missing track refused");
    }
}

// Offline render of `g` with an optional automation snapshot; interleaved L R floats with the pre-roll dropped.
static std::vector<float> offlineKeyed (const GraphSpec& g, int frames, const AutomationSpec* s = nullptr)
{
    OfflineSpec o; o.sampleRate = 48000; o.start = 0; o.length = frames; o.bitDepth = 32;
    OfflineRender off; ClipStore store;
    std::vector<float> lr;
    if (! off.begin (g, &store, o).empty()) return lr;
    if (s != nullptr && ! off.setAutomation (*s).empty()) { off.end(); return lr; }
    std::vector<uint8_t> bytes;
    while (! off.done()) if (off.pull (frames, bytes) <= 0) break;
    lr.resize (bytes.size() / 4);
    if (! bytes.empty()) std::memcpy (lr.data(), bytes.data(), bytes.size());
    off.end();
    return lr;
}
static double maxDiffLr (const std::vector<float>& a, const std::vector<float>& b, int ch)
{
    if (a.size() != b.size() || a.empty()) return 1.0;
    double d = 0.0;
    for (size_t i = (size_t) ch; i < a.size(); i += 2) d = std::max (d, (double) std::fabs (a[i] - b[i]));
    return d;
}

// R12b-strip-sidechain-finish cp1: (a) a parameter lane on the keyed compressor's threshold (runChainAutomated cuts the block
// into 64-sample cells, the key is offset per cell) gives the same output at 64/333/4096-frame blocks, serial or multicore, and
// live == offline. (b) The stem of the music track: the voice is rendered key-only (audible, no output, no sends: what
// stemsKey.ts makes of a soloed-away key source that plays in the full mix), so the stem's music is ducked sample for sample
// as in the full mix, also with latency on the voice. A stem that silences the voice instead (plain solo) does not duck.
static void testSidechainKeyAutomatedAndStem()
{
    std::printf ("sidechain key: automated keyed threshold 64 == 333 == 4096 and live == offline; music stem with a key-only voice == full mix\n");
    const int frames = 72000;
    const GraphSpec g = sidechainGraph (true);
    AutomationSpec s;
    s.gen = 3;
    AutomationSpec::Lane thr;
    thr.track = "music"; thr.kind = AutoKind::InsertParam; thr.pos = 0; thr.param = 0;
    thr.at = { 20000, 60000 }; thr.v = { -40.0, -20.0 }; thr.hold = { 0, 0 };
    s.lanes = { thr };

    Out ref;
    for (int w : { 0, 3 })
        for (int block : { 64, 333, 4096 })
        {
            Engine e; e.setSampleRate (48000.0);
            if (w > 0) e.setWorkerHost (std::make_unique<GraphWorkers> (e, w, false));
            Controller ctl (e);
            CHECK (ctl.setGraph (g).empty(), "keyed graph accepted");
            int applied = -1, ignored = -1;
            CHECK (ctl.setAutomation (s, &applied, &ignored).empty() && applied == 1 && ignored == 0, "threshold lane applied to the keyed compressor");
            ctl.play (0);
            gAllocs.store (0);
            gWorkerGuard.store (true);
            const Out o = renderAll (e, frames, block);
            gWorkerGuard.store (false);
            CHECK (gAllocs.load() == 0, "no allocation with an automated keyed chain");
            if (w == 0 && block == 64) { ref = o; continue; }
            double d = 0.0;
            for (int i = 0; i < frames; ++i) d = std::max ({ d, (double) std::fabs (o.l[(size_t) i] - ref.l[(size_t) i]), (double) std::fabs (o.r[(size_t) i] - ref.r[(size_t) i]) });
            std::printf ("    automated key, %d workers, block %d vs serial 64: max |diff| %.3g\n", w, block, d);
            CHECK (d == 0.0, "automated keyed chain: identical at every block size and worker count");
        }
    // The lane changes the ducking: under the voice the threshold is higher at the end (-20 dB) than at the start of the voice.
    const Out plainKeyed = keyRender (g, frames, 64, 0);
    const double dAuto = 20.0 * std::log10 (rmsR (ref, 52000, 58000) / std::max (rmsR (plainKeyed, 52000, 58000), 1e-12));
    std::printf ("    music under the voice near the end: automated threshold vs fixed -30: %+.2f dB\n", dAuto);
    CHECK (dAuto > 1.0, "the automated threshold acts on the keyed compressor (less ducking at -20 than at -30)");
    const auto offA = offlineKeyed (g, frames, &s);
    double dl = offA.size() == (size_t) frames * 2 ? 0.0 : 1.0;
    for (int i = 0; dl == 0.0 && i < frames; ++i)
        dl = std::max ({ dl, (double) std::fabs (ref.l[(size_t) i] - offA[(size_t) i * 2]), (double) std::fabs (ref.r[(size_t) i] - offA[(size_t) i * 2 + 1]) });
    std::printf ("    automated key: offline vs live max |diff| %.3g\n", dl);
    CHECK (dl == 0.0, "automated keyed chain: live == offline sample for sample");

    // (b) stems. Full mix vs the music stem: the voice renders key-only, the pad (not in the stem, not a key source) is silent.
    for (int lim = 0; lim < 2; ++lim)
    {
        const GraphSpec full = sidechainGraph (true, lim == 1);
        GraphSpec stem = full;
        stem.tracks[0].noOutput = true; // key-only voice
        stem.tracks[1].mute = true;     // pad soloed away
        const auto offFull = offlineKeyed (full, frames), offStem = offlineKeyed (stem, frames);
        double leak = offStem.empty() ? 1.0 : 0.0;
        for (size_t i = 0; i < offStem.size(); i += 2) leak = std::max (leak, (double) std::fabs (offStem[i]));
        const double dr = maxDiffLr (offFull, offStem, 1);
        std::printf ("    music stem%s: right (music) vs full mix max |diff| %.3g, voice leak on the left %.3g\n", lim ? " (limiter on the voice)" : "", dr, leak);
        CHECK (dr == 0.0, "the music stem is ducked exactly as in the full mix (key-only source)");
        // The left channel holds only the hard-right music's pan-law residue (cos(pi/2), ~1e-18); the voice peaks at 0.5.
        CHECK (leak < 1e-12, "a key-only source adds nothing to the stem");
        // Live keyed stem == offline keyed stem.
        Engine e; e.setSampleRate (48000.0); Controller ctl (e);
        CHECK (ctl.setGraph (stem).empty(), "stem graph with a key-only source accepted");
        ctl.play (0);
        const int64_t pre = ctl.outputLatency();
        const Out live = renderAll (e, frames + (int) pre, 64);
        double dlive = offStem.size() == (size_t) frames * 2 ? 0.0 : 1.0;
        for (int i = 0; dlive == 0.0 && i < frames; ++i) dlive = std::max (dlive, (double) std::fabs (live.r[(size_t) (i + pre)] - offStem[(size_t) i * 2 + 1]));
        CHECK (dlive == 0.0, "key-only stem: live == offline");
    }
    GraphSpec silenced = sidechainGraph (true);
    silenced.tracks[0].mute = true; silenced.tracks[1].mute = true;
    const auto offS = offlineKeyed (silenced, frames);
    double b = 0.0, a = 0.0;
    for (int i = 6000; i < 18000; ++i) b += (double) offS[(size_t) i * 2 + 1] * offS[(size_t) i * 2 + 1];
    for (int i = 36000; i < 48000; ++i) a += (double) offS[(size_t) i * 2 + 1] * offS[(size_t) i * 2 + 1];
    const double flat = 10.0 * std::log10 (b / std::max (a, 1e-24));
    std::printf ("    stem with the voice silenced instead: ducking %.2f dB\n", flat);
    CHECK (std::fabs (flat) < 0.5, "a silenced (muted) key source gives no ducking (why the stem keeps it key-only)");
}

// FEATURE-convolution-reverb: a convolution reverb on a track (its 128-frame latency compensated by PDC) and a longer IR on the
// master. The offline render equals the real-time engine sample for sample at 64/128/512-frame callbacks and any worker count.
static void testConvReverbNull()
{
    std::printf ("graph chains: convolution reverb on a track and the master, offline == real-time at 64/128/512\n");
    using mmdsp::FxType;
    GraphSpec g;
    g.chains = true;
    g.master = 0.9f;
    auto a = track ("a", 0.8f, -0.3f, { sine (0, 30000, 330.0f, 0.4f), click (4000, 0.8f) });
    a.inserts = { chainFx (FxType::ConvReverb, 0.4f) };
    a.inserts[0].p[0] = 4; a.inserts[0].p[1] = 20; a.inserts[0].p[3] = 140; a.inserts[0].p[4] = 120; // plate, pre-delay, width, low cut
    auto b = track ("b", 0.7f, 0.4f, { click (700, 0.9f), sine (8000, 20000, 550.0f, 0.3f) });
    g.tracks = { a, b };
    g.masterInserts = { chainFx (FxType::ConvReverb, 0.2f) };
    g.masterInserts[0].p[0] = 2; g.masterInserts[0].p[2] = 40; // concert hall trimmed to 40 %
    const int frames = 40000;
    const int lat = mmconv::kLat;

    int64_t pre = -1;
    const auto off = offlineFloats (g, frames, &pre);
    CHECK (off.size() == (size_t) frames * 2, "offline render of the convolution fixture");
    CHECK (pre == 2 * lat, "offline pre-roll = the track's convolution latency (PDC) + the master's");
    GraphSpec dry = g;
    for (auto& t : dry.tracks) t.inserts.clear();
    dry.masterInserts.clear();
    const auto plain = offlineFloats (dry, frames);
    double effect = 0.0;
    for (size_t i = 0; i < off.size() && i < plain.size(); ++i) effect = std::max (effect, (double) std::fabs (off[i] - plain[i]));
    CHECK (effect > 0.01, "the convolution reverb is audible in the export");

    for (int block : { 64, 128, 512 })
    {
        Engine e; e.setSampleRate (48000.0); Controller ctl (e);
        CHECK (ctl.setGraph (g).empty(), "convolution graph accepted");
        CHECK (ctl.pdcTotal() == lat && ctl.outputLatency() == pre, "live PDC + master latency = the export's pre-roll");
        ctl.play (0);
        gAllocs.store (0);
        gWorkerGuard.store (true);
        const Out rt = renderAll (e, frames + (int) pre, block);
        gWorkerGuard.store (false);
        CHECK (gAllocs.load() == 0, "no allocation while rendering convolution reverbs");
        double maxd = 0.0;
        bool exact = off.size() == (size_t) frames * 2;
        for (int i = 0; exact && i < frames; ++i)
        {
            const float l = rt.l[(size_t) (i + pre)], r = rt.r[(size_t) (i + pre)];
            maxd = std::max ({ maxd, (double) std::fabs (l - off[(size_t) i * 2]), (double) std::fabs (r - off[(size_t) i * 2 + 1]) });
        }
        exact = exact && maxd == 0.0;
        std::printf ("    block %d: offline vs real-time max |diff| %.3g\n", block, maxd);
        CHECK (exact, "convolution reverb: offline 32-bit samples equal the real-time engine (after the PDC pre-roll)");
    }
}

// FEATURE-convolution-reverb-user-ir: a user impulse response streamed into the clip store (protocol 28 `ir` field). The built-in
// studio room IR loaded as a stereo clip must sound exactly like the built-in IR (same convolver input, so the clip -> IR channel
// mapping is proven against the already direct-convolution-tested built-in path); offline == real time at 64/128/512 with the
// user IR; source 0 ignores the clip; a clip that is not in the store falls back to the built-in IR (never silence).
static void testConvUserIrNull()
{
    std::printf ("graph chains: convolution reverb with a user IR clip, offline == real-time at 64/128/512, == built-in from the same data\n");
    using mmdsp::FxType;
    const auto ir = mmconv::builtinIr (1, 48000.0);
    CHECK (ir.channels == 2, "studio room is a stereo IR");
    const int64_t len = ir.length();
    std::vector<float> inter ((size_t) len * 2);
    for (int64_t i = 0; i < len; ++i) { inter[(size_t) (2 * i)] = ir.ch[0][(size_t) i]; inter[(size_t) (2 * i + 1)] = ir.ch[1][(size_t) i]; }
    ClipStore store;
    CHECK (store.load (77, len).empty(), "IR clip announced");
    for (int64_t off = 0; off < len; off += 8 * kPageFrames)
        CHECK (store.write (77, off, std::min<int64_t> (8 * kPageFrames, len - off), inter.data() + off * 2).empty(), "IR chunk written");
    CHECK (store.end (77, len).empty(), "IR clip ended");

    auto graphWith = [] (bool user, uint32_t clip)
    {
        GraphSpec g;
        g.chains = true;
        g.master = 0.9f;
        auto a = track ("a", 0.8f, -0.3f, { sine (0, 30000, 330.0f, 0.4f), click (4000, 0.8f) });
        a.inserts = { chainFx (FxType::ConvReverb, 0.5f) };
        a.inserts[0].p[0] = 1; // the built-in studio room (what a fallback plays)
        a.inserts[0].p[2] = 70; // decay trim applies to user IRs too
        if (user) { a.inserts[0].p[7] = 1; a.inserts[0].irClip = clip; a.inserts[0].irCh = 2; }
        g.tracks = { a, track ("b", 0.7f, 0.4f, { click (700, 0.9f) }) };
        return g;
    };
    const int frames = 30000;
    auto offline = [&] (const GraphSpec& g)
    {
        OfflineSpec o; o.sampleRate = 48000; o.start = 0; o.length = frames; o.bitDepth = 32;
        OfflineRender off;
        std::vector<float> lr;
        if (! off.begin (g, &store, o).empty()) return lr;
        std::vector<uint8_t> bytes;
        while (! off.done()) if (off.pull (frames, bytes) <= 0) break;
        lr.resize (bytes.size() / 4);
        if (! bytes.empty()) std::memcpy (lr.data(), bytes.data(), bytes.size());
        off.end();
        return lr;
    };
    const auto user = offline (graphWith (true, 77));
    const auto builtin = offline (graphWith (false, 0));
    CHECK (user.size() == (size_t) frames * 2 && user == builtin, "user IR clip holding the built-in IR == the built-in IR, sample for sample");
    const auto missing = offline (graphWith (true, 999));
    CHECK (missing == builtin, "a user IR whose clip is not loaded falls back to the built-in IR");
    GraphSpec src0 = graphWith (true, 77); src0.tracks[0].inserts[0].p[7] = 0;
    CHECK (offline (src0) == builtin, "source = built-in ignores the clip");

    // a different user IR (the clip's L/R swapped) sounds different: the clip is really what plays
    std::vector<float> swapped (inter.size());
    for (int64_t i = 0; i < len; ++i) { swapped[(size_t) (2 * i)] = inter[(size_t) (2 * i + 1)]; swapped[(size_t) (2 * i + 1)] = inter[(size_t) (2 * i)]; }
    CHECK (store.load (78, len).empty() && store.write (78, 0, len, swapped.data()).empty() && store.end (78, len).empty(), "second IR clip");
    const auto other = offline (graphWith (true, 78));
    double d = 0.0;
    for (size_t i = 0; i < other.size() && i < builtin.size(); ++i) d = std::max (d, (double) std::fabs (other[i] - builtin[i]));
    CHECK (d > 1e-4, "another user IR changes the sound");

    const int64_t pre = mmconv::kLat;
    const GraphSpec g = graphWith (true, 78);
    const auto off = offline (g);
    for (int block : { 64, 128, 512 })
    {
        Engine e; e.setSampleRate (48000.0); Controller ctl (e); ctl.store = &store;
        CHECK (ctl.setGraph (g).empty(), "user IR graph accepted");
        ctl.play (0);
        gAllocs.store (0);
        gWorkerGuard.store (true);
        const Out rt = renderAll (e, frames + (int) pre, block);
        gWorkerGuard.store (false);
        CHECK (gAllocs.load() == 0, "no allocation while rendering a user IR");
        double maxd = 0.0;
        bool exact = off.size() == (size_t) frames * 2;
        for (int i = 0; exact && i < frames; ++i)
        {
            const float l = rt.l[(size_t) (i + pre)], r = rt.r[(size_t) (i + pre)];
            maxd = std::max ({ maxd, (double) std::fabs (l - off[(size_t) i * 2]), (double) std::fabs (r - off[(size_t) i * 2 + 1]) });
        }
        std::printf ("    block %d: user IR offline vs real-time max |diff| %.3g\n", block, maxd);
        CHECK (exact && maxd == 0.0, "user IR: offline 32-bit samples equal the real-time engine (after the PDC pre-roll)");
    }
    CHECK (store.unload (77).empty() && store.unload (78).empty(), "IR clips unloaded");
}

// Checkpoint 4: an impulse on a limited track lands on the same sample as the same impulse on a dry track (live: both late
// by the look-ahead; export: both at the timeline position).
static void testGraphChainsAlignment()
{
    std::printf ("graph chains: limited and dry track aligned, live and offline\n");
    using mmdsp::FxType;
    const int lat = mmdsp::limiterLook (48000.0);
    for (int which = 0; which < 2; ++which)
    {
        GraphSpec g; g.chains = true;
        auto lim = track ("lim", 1.0f, 0.0f, { click (1000, 0.1f) }, which == 1);
        lim.inserts = { chainFx (FxType::Limiter) };
        auto dry = track ("dry", 1.0f, 0.0f, { click (1000, 0.05f) }, which == 0);
        g.tracks = { lim, dry };
        Engine e; e.setSampleRate (48000.0); Controller ctl (e);
        CHECK (ctl.setGraph (g).empty(), "alignment graph");
        ctl.play (0);
        const Out rt = renderAll (e, 4800, 256);
        CHECK (firstNonZero (rt.l) == 1000 + lat, which == 0 ? "live: limited impulse at 1000 + look-ahead" : "live: dry impulse at 1000 + look-ahead");
        const auto off = offlineFloats (g, 4800);
        std::vector<float> l;
        for (size_t i = 0; i < off.size(); i += 2) l.push_back (off[i]);
        CHECK (firstNonZero (l) == 1000, which == 0 ? "export: limited impulse at 1000" : "export: dry impulse at 1000");
    }
}

// 3589aa cp1: a limiter on the MASTER delays the whole mix by its look-ahead (PDC only aligns tracks). Live: the impulse is
// late by the look-ahead and getPdc's numbers say so; export: the impulse is on the timeline sample and the rest equals live
// shifted by exactly that many samples.
static void testMasterLatency()
{
    std::printf ("3589aa: master limiter look-ahead dropped by the export, reported live\n");
    using mmdsp::FxType;
    const int lat = mmdsp::limiterLook (48000.0);
    GraphSpec g; g.chains = true;
    g.tracks = { track ("a", 1.0f, 0.0f, { click (1000, 0.5f), sine (2000, 8000, 330.0f, 0.4f) }) };
    g.masterInserts = { chainFx (FxType::Limiter) };
    g.masterInserts[0].p[0] = -6.0f; // ceiling below the sine: the limiter works
    const int frames = 12000;
    Engine e; e.setSampleRate (48000.0); Controller ctl (e);
    CHECK (ctl.setGraph (g).empty(), "master limiter graph");
    CHECK (ctl.pdcTotal() == 0 && ctl.masterLatency() == lat && ctl.outputLatency() == lat, "PDC 0, master look-ahead reported");
    ctl.play (0);
    const Out rt = renderAll (e, frames + lat, 128);
    CHECK (firstNonZero (rt.l) == 1000 + lat, "live: impulse at 1000 + master look-ahead");
    int64_t pre = -1;
    const auto off = offlineFloats (g, frames, &pre);
    CHECK (pre == lat, "export pre-roll = master look-ahead");
    std::vector<float> l;
    for (size_t i = 0; i < off.size(); i += 2) l.push_back (off[i]);
    CHECK (firstNonZero (l) == 1000, "export: impulse on the timeline sample");
    double maxd = off.size() == (size_t) frames * 2 ? 0.0 : 1.0;
    for (int i = 0; maxd == 0.0 && i < frames; ++i)
        maxd = std::max ({ maxd, (double) std::fabs (rt.l[(size_t) (i + lat)] - off[(size_t) i * 2]), (double) std::fabs (rt.r[(size_t) (i + lat)] - off[(size_t) i * 2 + 1]) });
    std::printf ("    live shifted by %d vs export max |diff| %.3g\n", lat, maxd);
    CHECK (maxd == 0.0, "export == live shifted by the master look-ahead, sample for sample");
    // A bypassed master limiter keeps its latency (same rule as tracks); an empty master chain has none.
    GraphSpec b = g; b.masterInserts[0].bypass = true;
    CHECK (ctl.setGraph (b).empty() && ctl.outputLatency() == lat, "bypassed master limiter keeps its look-ahead");
    GraphSpec none = g; none.masterInserts.clear();
    CHECK (ctl.setGraph (none).empty() && ctl.outputLatency() == 0, "no master chain: no extra latency");
    // 3589aab cp3: hosted plugin latency on the master is output latency too (master chain + plugin), with no PDC re-plan
    // (the master is not a track) and the track total unchanged; removing it returns to the chain's own look-ahead.
    CHECK (ctl.setGraph (g).empty(), "master limiter graph again");
    const auto replans = ctl.pdcReplanCount();
    CHECK (ctl.setPluginLatency ("@master", 300).empty(), "master plugin latency accepted");
    CHECK (ctl.masterLatency() == lat + 300 && ctl.outputLatency() == lat + 300 && ctl.pdcTotal() == 0, "master plugin latency adds to the output latency");
    CHECK (ctl.pdcReplanCount() == replans, "no PDC re-plan for a master-only latency change");
    CHECK (ctl.setPluginLatency ("@master", 0).empty() && ctl.outputLatency() == lat, "removed master plugin: chain look-ahead only");
}

// 3589aa cp2: delay/reverb buffers return to the pool. 12 tracks; 8 reverbs at once; the reverb moves from track k-8 to track
// k (k = 8..11) through setInsert and a graph, then 8 reverb tracks are removed and 8 new ones added. Nothing refused, no
// allocation on the audio thread, and the final layout sounds bit-identical to a fresh engine that had it from the start.
static void testHeavyReuse()
{
    std::printf ("3589aa: delay/reverb buffers reused (reverb moved across 12 tracks, removed tracks give buffers back)\n");
    using mmdsp::FxType;
    const int T = 60000, N = T + 24000, block = 128; // sources start at T: every move happens on silence
    auto make = [&] (int firstReverb, int count = 8) {
        GraphSpec g; g.chains = true;
        for (int k = 0; k < 12; ++k)
        {
            char id[8]; std::snprintf (id, sizeof id, "t%d", k);
            auto t = track (id, 0.7f, 0.0f, { click (T + 100 * k, 0.6f), sine (T + 500, 6000, 200.0f + 50.0f * (float) k, 0.2f) });
            if (k >= firstReverb && k < firstReverb + count) t.inserts = { chainFx (FxType::Eq), chainFx (FxType::Reverb, 0.5f) };
            else t.inserts = { chainFx (FxType::Eq) };
            g.tracks.push_back (t);
        }
        return g;
    };
    Engine e; e.setSampleRate (48000.0); Controller c (e);
    CHECK (c.setGraph (make (0)).empty(), "8 reverbs (the whole pool)");
    CHECK (e.heavyFree() == 0, "pool used up");
    c.play (0);
    int refused = 0, wrong = 0;
    const int G = 48 * block; // 6144 frames: block-aligned, more than the time rule (2 blocks + kMaxBlock + glide)
    auto step = [&] (int f) {
        const int k = 8 + (f - G) / (2 * G); // moves at G, 3G, 5G, 7G
        if (f < G || (f - G) % (2 * G) != 0 || k > 11) return;
        char from[8], to[8];
        std::snprintf (from, sizeof from, "t%d", k - 8);
        std::snprintf (to, sizeof to, "t%d", k);
        // `wrong` counts a too-early claim that was accepted (the buffer is still attached to the old position)
        if (k % 2 == 0)
        {   // setInsert: the old position is emptied, then (after the time rule) the new one gets the buffer
            if (! c.setInsert (from, 1, InsertSpec {}).empty()) ++refused;
            if (c.setInsert (to, 1, chainFx (FxType::Reverb, 0.5f)).empty()) ++wrong;
        }
        else
        {   // the same move by graphs: the whole move is refused while the pool is full, the removal alone is accepted
            if (c.setGraph (make (k - 7)).empty()) ++wrong;
            if (! c.setGraph (make (k - 7, 7)).empty()) ++refused;
        }
    };
    // Second half of each interval: the move is retried after the time rule (2 blocks + kMaxBlock + glide frames).
    auto retry = [&] (int f) {
        const int k = 8 + (f - 2 * G) / (2 * G); // retries at 2G, 4G, 6G, 8G (8G = 49152 < T)
        if (f < 2 * G || (f - 2 * G) % (2 * G) != 0 || k > 11) return;
        char to[8]; std::snprintf (to, sizeof to, "t%d", k);
        if (k % 2 == 0) { if (! c.setInsert (to, 1, chainFx (FxType::Reverb, 0.5f)).empty()) ++refused; }
        else if (! c.setGraph (make (k - 7)).empty()) ++refused;
    };
    gAllocs.store (0);
    const Out o = renderAll (e, N, block, [&] (int f) { step (f); retry (f); });
    CHECK (gAllocs.load() == 0, "no allocation on the audio thread while buffers move");
    CHECK (refused == 0, "no move refused once its buffer was back");
    CHECK (wrong == 0, "a claim before the time rule is refused (the audio thread may still read the old position)");
    CHECK (e.heavyFree() == 0 && e.chain (c.nodeOf ("t11")).ins[1].heavy.load() != nullptr, "reverb now on t4..t11 (8 buffers)");
    CHECK (e.chain (c.nodeOf ("t0")).ins[1].heavy.load() == nullptr, "t0's buffer detached");

    Engine fe; fe.setSampleRate (48000.0); Controller fc (fe);
    CHECK (fc.setGraph (make (4)).empty(), "fresh engine with the final layout");
    fc.play (0);
    const Out ref = renderAll (fe, N, block);
    bool equal = true;
    for (int i = T; i < N; ++i) if (o.l[(size_t) i] != ref.l[(size_t) i] || o.r[(size_t) i] != ref.r[(size_t) i]) { equal = false; break; }
    double energy = 0.0;
    for (int i = T; i < N; ++i) energy += std::fabs (ref.l[(size_t) i]);
    CHECK (energy > 1.0, "the final layout is audible");
    CHECK (equal, "final layout bit-identical to a fresh engine");

    // Removed tracks give their buffers back: swap to 8 new reverb tracks, accepted after the time rule.
    GraphSpec repl; repl.chains = true;
    for (int k = 0; k < 8; ++k)
    {
        char id[8]; std::snprintf (id, sizeof id, "n%d", k);
        auto t = track (id, 1.0f, 0.0f, {});
        t.inserts = { chainFx (FxType::Delay, 0.3f) };
        repl.tracks.push_back (t);
    }
    GraphSpec empty; empty.chains = true; empty.tracks = { track ("x", 1.0f, 0.0f, {}) };
    CHECK (c.setGraph (empty).empty(), "all reverb tracks removed");
    renderAll (e, 4096, block);          // the swap applies, the old graph is reclaimed
    CHECK (! c.setGraph (repl).empty(), "buffers of removed tracks not reusable yet");
    renderAll (e, 8192, block);          // time rule passes
    CHECK (c.setGraph (repl).empty(), "8 delays on new tracks accepted with the removed tracks' buffers");
    CHECK (e.heavyFree() == 0, "still 8 buffers in total (reused, none allocated beyond the pool)");
}

// Checkpoint 6 + review notes: chain edits through a new graph allocate nothing on the audio thread; re-publishing an
// unchanged graph neither re-fades nor flushes a chain (after the 128-sample swap crossfade the output is bit-identical);
// an empty chain in an authoritative graph removes the processors; a C++ spec without `chains` leaves chains alone.
static void testGraphChainsUpdates()
{
    std::printf ("graph chains: re-publish keeps state, chain edits allocate nothing, absent = empty\n");
    using mmdsp::FxType;
    GraphSpec g; g.chains = true;
    auto t = track ("t", 0.9f, 0.0f, { sine (0, 30000, 330.0f, 0.4f), click (3000, 0.9f) });
    t.inserts = { chainFx (FxType::Reverb, 0.5f), chainFx (FxType::Eq) };
    g.tracks = { t };
    const int N = 24000, half = 9600;
    Engine re; re.setSampleRate (48000.0); Controller rc (re);
    CHECK (rc.setGraph (g).empty(), "reference graph");
    rc.play (0);
    const Out ref = renderAll (re, N, 128);

    Engine e; e.setSampleRate (48000.0); Controller c (e);
    CHECK (c.setGraph (g).empty(), "graph");
    c.play (0);
    Out o; o.l.resize ((size_t) N); o.r.resize ((size_t) N);
    for (int f = 0; f < N; f += 128)
    {
        if (f == half) CHECK (c.setGraph (g).empty(), "same graph re-published");
        RtGuard guard; e.render (o.l.data() + f, o.r.data() + f, std::min (128, N - f));
    }
    bool equal = true;
    for (int i = half + kCrossfadeSamples; i < N; ++i) if (o.l[(size_t) i] != ref.l[(size_t) i] || o.r[(size_t) i] != ref.r[(size_t) i]) equal = false;
    CHECK (equal,"after the swap crossfade the re-published graph's output is bit-identical (no flush, no re-fade)");

    // Edits: replace the reverb by a delay (new heavy buffer, claimed on the control thread), bypass the EQ, then remove all.
    GraphSpec g2 = g;
    g2.tracks[0].inserts = { chainFx (FxType::Delay, 0.5f), chainFx (FxType::Eq) };
    g2.tracks[0].inserts[1].bypass = true;
    GraphSpec g3 = g; g3.tracks[0].inserts.clear();
    gAllocs.store (0);
    for (int f = 0; f < N; f += 128)
    {
        if (f == 2560) CHECK (c.setGraph (g2).empty(), "chain edited by a new graph");
        if (f == 12800) CHECK (c.setGraph (g3).empty(), "chain emptied by a new graph");
        RtGuard guard; e.render (o.l.data() + f, o.r.data() + f, std::min (128, N - f));
    }
    CHECK (gAllocs.load() == 0, "no allocation on the audio thread while chains change");
    CHECK (! e.chain (0).active(), "absent inserts in an authoritative graph = every position empty");

    // A C++ spec without `chains` keeps what setInsert put there (all existing callers).
    GraphSpec legacy; legacy.tracks = { track ("t", 0.9f, 0.0f, {}) };
    CHECK (c.setInsert ("t", 0, chainFx (FxType::Eq)).empty(), "setInsert");
    CHECK (c.setGraph (legacy).empty(), "legacy graph");
    CHECK (e.chain (0).ins[0].type.load() == (uint8_t) FxType::Eq, "legacy graph leaves the chain alone");
    // Too many delay/reverb positions for the pool: refused whole, the running graph untouched.
    GraphSpec heavy; heavy.chains = true;
    for (int k = 0; k < 9; ++k)
    {
        char id[8]; std::snprintf (id, sizeof id, "h%d", k);
        auto h = track (id, 1.0f, 0.0f, {});
        h.inserts = { chainFx (FxType::Reverb) };
        heavy.tracks.push_back (h);
    }
    Engine he; he.setSampleRate (48000.0); Controller hc (he);
    CHECK (hc.setGraph (g).empty(), "graph before the refused one");
    CHECK (! hc.setGraph (heavy).empty(), "9 reverbs refused (pool of 8)");
    CHECK (hc.trackCount() == 1, "refused graph left the running graph in place");
}

// DAW-E7c: automation snapshot applied per sample. Reference = snapshotValueAt (src/shared/music/automationSnapshot.ts) in
// double, the dB -> gain formula and the engine's own glide, so every output sample must match exactly; offline equals live;
// a graph re-publish keeps the lanes; stale/invalid snapshots refused; objects reclaimed; no allocation while rendering.
static double refValue (const std::vector<int64_t>& at, const std::vector<double>& v, const std::vector<uint8_t>& h, int64_t s)
{
    const size_t n = at.size();
    if (s <= at[0]) return v[0];
    if (s >= at[n - 1]) return v[n - 1];
    size_t lo = 0, hi = n - 1;
    while (hi - lo > 1) { const size_t mid = (lo + hi) >> 1; if (at[mid] <= s) lo = mid; else hi = mid; }
    if (h[lo]) return v[lo];
    return v[lo] + (v[hi] - v[lo]) * ((double) (s - at[lo]) / (double) (at[hi] - at[lo]));
}

static void testAutomation()
{
    std::printf ("DAW-E7c: automation lanes per sample (volume exact incl. hold + glide, pan, live = offline, re-publish, refusals)\n");
    GraphSpec g;
    g.master = 1.0f;
    g.tracks.push_back (track ("a", 1.0f, 0.0f, { dc (0, 100000, 0.5f) }));
    g.tracks.push_back (track ("b", 1.0f, 0.0f, { dc (0, 100000, 0.25f) }));
    AutomationSpec s;
    s.gen = 3;
    AutomationSpec::Lane vol;
    vol.track = "a"; vol.kind = AutoKind::Volume;
    vol.at = { 0, 48000, 60000, 70000 }; vol.v = { 0.0, -12.0, -6.0, 0.0 }; vol.hold = { 0, 0, 1, 0 };
    AutomationSpec::Lane pan;
    pan.track = "b"; pan.kind = AutoKind::Pan;
    pan.at = { 0, 30000 }; pan.v = { 0.0, 1.0 }; pan.hold = { 0, 0 };
    s.lanes = { vol, pan };
    const int frames = 80000;

    Engine e; e.setSampleRate (48000.0); Controller ctl (e);
    CHECK (ctl.setGraph (g).empty(), "graph accepted");
    int applied = -1, ignored = -1;
    CHECK (ctl.setAutomation (s, &applied, &ignored).empty() && applied == 2 && ignored == 0, "snapshot accepted, both lanes applied");
    ctl.play (0);
    const long before = gAllocs.load();
    const Out rt = renderAll (e, frames, 333, [&] (int f) { if (f == 20313) ctl.setGraph (g); }); // re-publish mid-ramp
    CHECK (gAllocs.load() == before, "no allocation while rendering automation");

    // Exact reference: the engine's glides toward the automated gain (a) and pan (b), multiplied and summed the same way.
    float pl = 0, pr = 0;
    panGains (0.0f, pl, pr, 1);
    const float step = 1.0f / (float) kSlewSamples;
    float sg = 1.0f;
    double gv = std::numeric_limits<double>::quiet_NaN();
    float gk = 1.0f;
    float sp = 0.0f, bpl = pl, bpr = pr;
    int bad = 0, firstBad = -1;
    for (int i = 0; i < frames; ++i)
    {
        const double v = refValue (vol.at, vol.v, vol.hold, i);
        if (! (v == gv)) { gv = v; gk = (float) std::clamp (1.0 * std::pow (10.0, v / 20.0), 0.0, (double) kMaxGain); }
        const float d = gk - sg;
        sg = d > step ? sg + step : (d < -step ? sg - step : gk);
        const float tp = (float) std::clamp (refValue (pan.at, pan.v, pan.hold, i), -1.0, 1.0);
        const float dp = tp - sp;
        if (sp != tp) { sp = dp > step ? sp + step : (dp < -step ? sp - step : tp); panGains (sp, bpl, bpr, 1); }
        const float va = 0.5f * sg, vb = 0.25f;
        const float wantL = (float) (((double) (va * pl) + (double) (vb * bpl)) * 1.0);
        const float wantR = (float) (((double) (va * pr) + (double) (vb * bpr)) * 1.0);
        if (i < 20313 || i >= 20313 + kCrossfadeSamples) // the re-publish crossfade mixes two identical graphs in double: checked below
            if (rt.l[(size_t) i] != wantL || rt.r[(size_t) i] != wantR) { if (firstBad < 0) firstBad = i; ++bad; }
    }
    if (bad) std::printf ("  %d mismatches, first at %d: got %.9g / %.9g\n", bad, firstBad, rt.l[(size_t) firstBad], rt.r[(size_t) firstBad]);
    CHECK (bad == 0, "every sample equals the reference (volume ramp, hold step with glide, pan ramp)");
    float jump = 0.0f;
    for (int i = 20313; i < 20313 + kCrossfadeSamples; ++i) jump = std::max (jump, std::fabs (rt.l[(size_t) i] - rt.l[(size_t) i - 1]));
    CHECK (jump < 1.0e-4f, "a graph re-publish keeps the lanes (no step)");

    // Offline render of the same graph + lanes equals live, sample for sample (no re-publish in either run).
    Engine e2; e2.setSampleRate (48000.0); Controller c2 (e2);
    c2.setGraph (g); c2.setAutomation (s); c2.play (0);
    const Out live = renderAll (e2, frames, 512);
    OfflineSpec o; o.sampleRate = 48000; o.start = 0; o.length = frames; o.bitDepth = 32;
    OfflineRender off; ClipStore store;
    CHECK (off.begin (g, &store, o).empty() && off.setAutomation (s).empty(), "offline render with lanes starts");
    std::vector<uint8_t> bytes;
    while (! off.done()) CHECK (off.pull (frames, bytes) > 0, "offline pull");
    bool exact = bytes.size() == (size_t) frames * 8;
    for (int i = 0; exact && i < frames; ++i)
    {
        float l, r;
        std::memcpy (&l, bytes.data() + (size_t) i * 8, 4);
        std::memcpy (&r, bytes.data() + (size_t) i * 8 + 4, 4);
        if (l != live.l[(size_t) i] || r != live.r[(size_t) i]) exact = false;
    }
    CHECK (exact, "offline automation equals live automation, sample for sample");
    off.end();

    // Refusals and reclaim.
    AutomationSpec older = s; older.gen = 2;
    CHECK (ctl.setAutomation (older) == "stale automation", "an older gen is refused");
    AutomationSpec badv = s; badv.gen = 9; badv.lanes[0].v[1] = 30.0;
    CHECK (ctl.setAutomation (badv) == "point value is out of range", "out-of-range value refused");
    AutomationSpec dup = s; dup.gen = 9; dup.lanes.push_back (s.lanes[0]);
    CHECK (ctl.setAutomation (dup) == "duplicate lane", "duplicate lane refused");
    AutomationSpec masterPan = s; masterPan.gen = 10; masterPan.lanes[1].track = "@master";
    CHECK (ctl.setAutomation (masterPan, &applied, &ignored).empty() && applied == 1 && ignored == 1, "master pan is ignored (no master pan in the engine)");
    for (int k = 0; k < 20; ++k) { AutomationSpec x = s; x.gen = 11 + (uint64_t) k; ctl.setAutomation (x); renderAll (e, 512, 512); ctl.reclaim(); }
    CHECK (ctl.automationObjects() <= 2, "applied automation objects are reclaimed");
    AutomationSpec none; none.gen = 100;
    CHECK (ctl.setAutomation (none).empty(), "an empty snapshot clears the lanes");
}

// 3589g: built-in parameter and dry/wet lanes. EQ band 3 gain (p[7], dB) ramps 0 -> +12 dB over 1 s on a 2.5 kHz sine, then
// the EQ's dry/wet goes 1 -> 0. Live at 64/333/512-frame callbacks equals the offline render bit for bit; the gain is audible;
// at dry/wet 0 the output is exactly the dry signal; no allocation; bad lanes refused.
static void testBuiltinAutomation()
{
    std::printf ("3589g: built-in parameter + dry/wet lanes (EQ gain 0 -> +12 dB over 1 s), live == offline at 64/333/512, no allocation\n");
    using mmdsp::FxType;
    GraphSpec g;
    g.chains = true;
    g.master = 1.0f;
    auto a = track ("a", 1.0f, 0.0f, { sine (0, 100000, 2500.0f, 0.2f) });
    a.inserts = { chainFx (FxType::Eq) };
    g.tracks = { a };
    AutomationSpec s;
    s.gen = 5;
    AutomationSpec::Lane gain;
    gain.track = "a"; gain.kind = AutoKind::InsertParam; gain.pos = 0; gain.param = 7;
    gain.at = { 0, 48000 }; gain.v = { 0.0, 12.0 }; gain.hold = { 0, 0 };
    AutomationSpec::Lane mix;
    mix.track = "a"; mix.kind = AutoKind::InsertMix; mix.pos = 0;
    mix.at = { 60000, 70000 }; mix.v = { 1.0, 0.0 }; mix.hold = { 0, 0 };
    s.lanes = { gain, mix };
    const int frames = 80000;

    OfflineSpec o; o.sampleRate = 48000; o.start = 0; o.length = frames; o.bitDepth = 32;
    OfflineRender off; ClipStore store;
    CHECK (off.begin (g, &store, o).empty() && off.setAutomation (s).empty(), "offline render with built-in lanes starts");
    std::vector<uint8_t> bytes;
    while (! off.done()) CHECK (off.pull (frames, bytes) > 0, "offline pull");
    off.end();
    CHECK (bytes.size() == (size_t) frames * 8, "offline length");
    std::vector<float> offL ((size_t) frames);
    for (int i = 0; i < frames && bytes.size() == (size_t) frames * 8; ++i) std::memcpy (&offL[(size_t) i], bytes.data() + (size_t) i * 8, 4);

    Out first;
    for (int block : { 64, 333, 512 })
    {
        Engine e; e.setSampleRate (48000.0); Controller ctl (e);
        CHECK (ctl.setGraph (g).empty(), "graph accepted");
        int applied = -1, ignored = -1;
        CHECK (ctl.setAutomation (s, &applied, &ignored).empty() && applied == 2 && ignored == 0, "both built-in lanes applied");
        ctl.play (0);
        gAllocs.store (0);
        const Out rt = renderAll (e, frames, block);
        CHECK (gAllocs.load() == 0, "no allocation while rendering built-in automation");
        int bad = 0, firstBad = -1;
        for (int i = 0; i < frames; ++i) if (rt.l[(size_t) i] != offL[(size_t) i]) { if (firstBad < 0) firstBad = i; ++bad; }
        if (bad) std::printf ("  block %d: %d mismatches, first at %d\n", block, bad, firstBad);
        CHECK (bad == 0, "live equals offline bit for bit");
        if (block == 64) first = rt;
    }

    // Reference without lanes: the same insert path with the EQ at dry/wet 0 (the dry signal).
    GraphSpec dry = g;
    dry.tracks[0].inserts[0].mix = 0.0f;
    Engine e0; e0.setSampleRate (48000.0); Controller c0 (e0);
    c0.setGraph (dry); c0.play (0);
    const Out plain = renderAll (e0, frames, 512);
    auto rms = [] (const std::vector<float>& v, int a0, int a1) { double q = 0; for (int i = a0; i < a1; ++i) q += (double) v[(size_t) i] * v[(size_t) i]; return std::sqrt (q / (a1 - a0)); };
    const double rStart = rms (first.l, 0, 2000) / rms (plain.l, 0, 2000);
    const double rEnd = rms (first.l, 46000, 50000) / rms (plain.l, 46000, 50000);
    std::printf ("  level vs dry: start %.3f, after the ramp %.3f (+12 dB = 3.981)\n", rStart, rEnd);
    CHECK (rStart < 1.05, "the ramp starts near 0 dB");
    CHECK (rEnd > 3.5 && rEnd < 4.1, "after the ramp the band is about +12 dB");
    bool dryExact = true;
    for (int i = 72000; i < frames; ++i) if (first.l[(size_t) i] != plain.l[(size_t) i]) { dryExact = false; break; }
    CHECK (dryExact, "dry/wet automated to 0: exactly the dry signal");

    // Refusals.
    Engine e3; e3.setSampleRate (48000.0); Controller c3 (e3);
    c3.setGraph (g);
    AutomationSpec bp = s; bp.gen = 6; bp.lanes[0].param = 32;
    CHECK (c3.setAutomation (bp) == "lane param is invalid", "parameter index 32 refused");
    AutomationSpec bpos = s; bpos.gen = 7; bpos.lanes[1].pos = 6;
    CHECK (c3.setAutomation (bpos) == "lane position is invalid", "chain position 6 refused");
    AutomationSpec bv = s; bv.gen = 8; bv.lanes[0].v[1] = 2.0e6;
    CHECK (c3.setAutomation (bv) == "point value is out of range", "out-of-bound parameter value refused");
    AutomationSpec bm = s; bm.gen = 9; bm.lanes[1].v[0] = 1.5;
    CHECK (c3.setAutomation (bm) == "point value is out of range", "dry/wet above 1 refused");
}

// DAW-E7c2: plugin parameter lanes through the engine's insert path. The "plugin" is an in-process synchronous host (no child
// process) applying parameter 7 as a gain from each change's offset on. Output = input x q(content sample) delayed by the insert
// latency (2 x blockFrames), with q = the lane sampled at the start of its 32-sample grid cell (spec section 8.1); callbacks of 333
// samples (segments never aligned with the grid or the handoff block); no allocation; >16 parameters on one insert are ignored.
namespace e7c2
{
struct Host
{
    mmph::HandoffServer server;
    float cur = 1.0f;
    explicit Host (const mmph::RegionView& v) : server (v) {}
    static void post (void* ctx)
    {
        auto* h = static_cast<Host*> (ctx);
        h->server.pump ([h] (float* const* io, int nch, int n, const mmph::MidiEvt*, int, const mmph::ParamEvt* pe, int pc)
        {
            int k = 0;
            for (int i = 0; i < n; ++i)
            {
                for (; k < pc && pe[k].offset == (uint32_t) i; ++k) if (pe[k].id == 7) h->cur = pe[k].value;
                for (int c = 0; c < nch; ++c) io[c][i] *= h->cur;
            }
        });
    }
};
}

static void testPluginParamLanes()
{
    std::printf ("DAW-E7c2: plugin parameter lane through the insert path: output = input x q(content) after the insert latency, exact\n");
    constexpr uint32_t F = 256;
    GraphSpec g;
    g.master = 1.0f;
    g.tracks.push_back (track ("a", 1.0f, 0.0f, { dc (0, 100000, 0.5f) }));
    AutomationSpec s;
    s.gen = 1;
    AutomationSpec::Lane p;
    p.track = "a"; p.kind = AutoKind::PluginParam; p.pos = 0; p.param = 7;
    p.at = { 1000, 5096, 9000 }; p.v = { 0.0, 1.0, 0.25 }; p.hold = { 0, 1, 0 }; // ramp up, hold, then a step at 9000 + ramp
    s.lanes = { p };

    mmph::RegionView v;
    v.lay.channels = 2; v.lay.blockFrames = F; v.lay.slots = 4; v.lay.generation = 1;
    CHECK (v.lay.compute(), "region layout");
    std::vector<uint8_t> mem (v.lay.total + 64, 0);
    v.base = reinterpret_cast<uint8_t*> ((reinterpret_cast<uintptr_t> (mem.data()) + 63) & ~(uintptr_t) 63);
    v.initialise();
    e7c2::Host host (v);
    mmph::HandoffClient cl; cl.prepare (2, F, false); cl.attach (&v, &e7c2::Host::post, &host);
    mmph::PluginInsert ins; ins.prepare (&cl, 2, F);

    Engine e; e.setSampleRate (48000.0); Controller ctl (e);
    CHECK (ctl.setGraph (g).empty(), "graph accepted");
    CHECK (e.setPluginInsert (ctl.nodeOf ("a"), 0, &ins) == nullptr, "insert published");
    int applied = -1, ignored = -1;
    CHECK (ctl.setAutomation (s, &applied, &ignored).empty() && applied == 1 && ignored == 0, "parameter lane applied (not ignored)");
    ctl.play (0);
    const int frames = 16000;
    const long before = gAllocs.load();
    const Out rt = renderAll (e, frames, 333);
    CHECK (gAllocs.load() == before, "no allocation while rendering parameter lanes");

    float pl = 0, pr = 0;
    panGains (0.0f, pl, pr, 1);
    const int lat = 2 * (int) F;
    int bad = 0, firstBad = -1;
    for (int i = 4 * (int) F; i < frames; ++i)
    {
        const int64_t c = i - lat;
        const int64_t cell = c - (((c % mmph::kParamGrid) + mmph::kParamGrid) % mmph::kParamGrid);
        const float q = (float) std::clamp (refValue (p.at, p.v, p.hold, cell), 0.0, 1.0);
        const float wantL = (0.5f * pl) * q, wantR = (0.5f * pr) * q;
        if (rt.l[(size_t) i] != wantL || rt.r[(size_t) i] != wantR) { if (firstBad < 0) firstBad = i; ++bad; }
    }
    if (bad) std::printf ("  %d mismatches, first at %d: got %.9g\n", bad, firstBad, rt.l[(size_t) firstBad]);
    CHECK (bad == 0, "every sample = input x q(content - latency), exactly (ramp, hold, step)");
    CHECK (cl.counters.paramDropped.load() == 0 && host.server.paramsRejected == 0, "nothing dropped or rejected");

    // 17 parameters on one insert: the 17th is ignored and counted; a parameter lane on an unknown track is ignored too
    AutomationSpec many; many.gen = 2;
    for (uint32_t k = 0; k < 17; ++k) { AutomationSpec::Lane x = p; x.param = 100 + k; many.lanes.push_back (x); }
    AutomationSpec::Lane other = p; other.track = "nope"; many.lanes.push_back (other);
    CHECK (ctl.setAutomation (many, &applied, &ignored).empty() && applied == 16 && ignored == 2, "16 parameters per insert played, the 17th and an unknown track ignored");
    e.setPluginInsert (ctl.nodeOf ("a"), 0, nullptr);
}

// DAW-CARRY-3d cp2-3: a comp (two takes, one take change with an equal-power crossfade) as overlapping audio clips, exactly as
// compToClips (src/shared/audioGraph.ts) builds them. The real-time engine, the offline render (twice: stable hash) and an
// analytic reference agree; no allocation in the callback.
static void testCompCrossfade()
{
    std::printf("comp: take regions and a crossfade, real time equals offline equals the analytic reference\n");
    const int64_t total = kPageFrames * 40, edge = 20000, half = 480;
    ClipStore store;
    std::vector<float> a ((size_t) total * 2), b ((size_t) total * 2);
    for (int64_t i = 0; i < total; ++i)
    {
        a[(size_t) i * 2] = 0.5f * (float) std::sin (0.05 * (double) i);       a[(size_t) i * 2 + 1] = 0.25f * (float) std::sin (0.03 * (double) i);
        b[(size_t) i * 2] = 0.4f * (float) std::sin (0.11 * (double) i + 1.0); b[(size_t) i * 2 + 1] = 0.3f * (float) std::cos (0.07 * (double) i);
    }
    for (uint32_t h = 1; h <= 2; ++h)
        CHECK (store.load (h, total).empty() && store.write (h, 0, total, (h == 1 ? a : b).data()).empty() && store.end (h, total).empty(), "take source streamed");
    auto audio = [&] (uint32_t h, int64_t start, int64_t len, int64_t fin, int64_t fout)
    {
        Clip c; c.source = Source::Audio; c.handle = h; c.start = start; c.length = len; c.offset = start; // takes sit at timeline 0, source 0
        c.fadeIn = fin; c.fadeOut = fout; c.fadeInEqualPower = c.fadeOutEqualPower = true; return c;
    };
    GraphSpec g;
    g.tracks.push_back (track ("comp", 1.0f, 0.0f, { audio (1, 0, edge + half, 0, 2 * half), audio (2, edge - half, 30000 - (edge - half), 2 * half, 0) }));
    const int frames = 30000;

    Engine e; e.setSampleRate (48000.0); Controller ctl (e); ctl.store = &store;
    CHECK (ctl.setGraph (g).empty(), "comp graph accepted");
    ctl.play (0);
    const long allocs = gAllocs.load();
    const Out rt = renderAll (e, frames, 256);
    CHECK (gAllocs.load() == allocs, "no allocation in the callback while rendering a comp");
    CHECK (e.stats().missingFrames == 0, "no missing media");

    // analytic reference: stereo audio at pan 0 is a balance, both sides at unity (clip test "pan is a balance"); fade rule of fadeGain with k and len
    const double pan = 1.0;
    float worst = 0.0f;
    bool windowSeen = false;
    for (int64_t p = 0; p < frames; ++p)
    {
        double l = 0.0, r = 0.0;
        if (p < edge + half)
        {
            const int64_t j = (edge + half) - 1 - p;
            const double gA = j < 2 * half ? std::sin ((double) j / (2.0 * half) * 1.5707963267948966) : 1.0;
            l += a[(size_t) p * 2] * gA; r += a[(size_t) p * 2 + 1] * gA;
        }
        if (p >= edge - half)
        {
            const int64_t k = p - (edge - half);
            const double gB = k < 2 * half ? std::sin ((double) k / (2.0 * half) * 1.5707963267948966) : 1.0;
            l += b[(size_t) p * 2] * gB; r += b[(size_t) p * 2 + 1] * gB;
            if (k < 2 * half) windowSeen = true;
        }
        worst = std::max ({ worst, std::fabs (rt.l[(size_t) p] - (float) (l * pan)), std::fabs (rt.r[(size_t) p] - (float) (r * pan)) });
    }
    CHECK (windowSeen && worst < 1.0e-5f, "comp output matches the analytic take/crossfade reference");
    CHECK (std::fabs (rt.l[10000] - (float) (a[10000 * 2] * pan)) < 1.0e-6f, "before the window only take A plays");
    CHECK (std::fabs (rt.l[25000] - (float) (b[25000 * 2] * pan)) < 1.0e-6f, "after the window only take B plays");

    uint64_t hashes[2] = { 0, 0 };
    for (int run = 0; run < 2; ++run)
    {
        OfflineSpec o; o.sampleRate = 48000; o.start = 0; o.length = frames; o.bitDepth = 32;
        OfflineRender off;
        CHECK (off.begin (g, &store, o).empty(), "offline comp render starts");
        std::vector<uint8_t> bytes;
        while (! off.done()) CHECK (off.pull (frames, bytes) > 0, "offline pull");
        bool exact = bytes.size() == (size_t) frames * 8;
        for (int i = 0; exact && i < frames; ++i)
        {
            float l, r;
            std::memcpy (&l, bytes.data() + (size_t) i * 8, 4);
            std::memcpy (&r, bytes.data() + (size_t) i * 8 + 4, 4);
            if (l != rt.l[(size_t) i] || r != rt.r[(size_t) i]) exact = false;
        }
        CHECK (exact, "offline comp render equals the real-time engine, sample for sample");
        CHECK (off.missingFrames() == 0, "offline: no missing media");
        hashes[run] = off.floatHash();
        off.end();
    }
    CHECK (hashes[0] != 0 && hashes[0] == hashes[1], "offline comp render hash is stable across two runs");
    std::printf("  comp float hash %016llx\n", (unsigned long long) hashes[0]);
}

// DAW-CARRY-2b cp3: insert chains on a bus, an aux return and the master take live parameter changes without clicks or allocation.
static float maxStep (const std::vector<float>& v, size_t from, size_t to)
{
    float m = 0.0f;
    for (size_t i = std::max<size_t> (from, 1); i < to && i < v.size(); ++i) m = std::max (m, std::fabs (v[i] - v[i - 1]));
    return m;
}

static void testRoutedInsertUpdates()
{
    std::printf ("routing: live insert updates on bus, aux and master are click-free\n");
    using mmdsp::FxType;
    auto lowPass = [] (float hz, bool bypass, float mix) {
        InsertSpec s; s.type = (uint8_t) FxType::LowPass; s.mix = mix; s.bypass = bypass;
        mmdsp::defaultParams (FxType::LowPass, s.p.data()); s.p[0] = hz; s.p[1] = 48;
        return s;
    };
    GraphSpec g; g.master = 1.0f;
    auto a = track ("a", 1.0f, 0.0f, { sine (0, 200000, 3000.0f, 0.5f) }); a.outTo = "bus"; a.sends.push_back ({ "aux", 0.5f, true });
    g.tracks.push_back (a); g.tracks.push_back (track ("bus", 1.0f, 0.0f, {})); g.tracks.push_back (track ("aux", 1.0f, 0.0f, {}));
    Engine e; e.setSampleRate (48000.0); Controller c (e);
    CHECK (c.setGraph (g).empty(), "routed graph accepted");
    CHECK (c.setInsert ("bus", 0, lowPass (20000.0f, false, 1.0f)).empty(), "bus insert");
    CHECK (c.setInsert ("aux", 0, lowPass (20000.0f, false, 1.0f)).empty(), "aux insert");
    CHECK (c.setInsert ("@master", 0, lowPass (20000.0f, false, 1.0f)).empty(), "master insert");
    c.play (0);
    const long before = gAllocs.load();
    const Out o = renderAll (e, 48000, 128, [&] (int f) {
        if (f == 9600) c.setInsert ("bus", 0, lowPass (200.0f, false, 1.0f));
        if (f == 19200) c.setInsert ("aux", 0, lowPass (200.0f, false, 1.0f));
        if (f == 28800) c.setInsert ("@master", 0, lowPass (200.0f, false, 0.5f));
        if (f == 38400) c.setInsert ("bus", 0, lowPass (200.0f, true, 1.0f));
    });
    CHECK (gAllocs.load() == before, "insert updates allocate nothing on the audio thread");
    const float natural = maxStep (o.l, 4800, 9600);
    CHECK (natural > 0.05f, "source is audible before the updates");
    // The steepest sample step of the whole run stays within the source's own steepest step: no click at any update.
    CHECK (maxStep (o.l, 9600, 48000) <= natural * 1.05f, "no click on any live insert update");
    float tailPeak = 0.0f;
    for (size_t i = 30000; i < 38000; ++i) tailPeak = std::max (tailPeak, std::fabs (o.l[i]));
    CHECK (tailPeak < 0.1f, "bus, aux and master low passes take effect");
    CHECK (c.setInsert ("bus", 3, lowPass (200.0f, false, 2.0f)).size() > 0, "bad dry/wet refused");
    CHECK (c.setInsert ("nope", 0, lowPass (200.0f, false, 1.0f)).size() > 0, "unknown target refused");
}

// ---- MX-0 cp1: 64-bit summing, no internal clipping ----
static void testDoubleSumming()
{
    std::printf ("MX-0 cp1: double accumulators (64 full-scale tracks, cancellation below float resolution)\n");
    float pl = 0, pr = 0;
    panGains (-1.0f, pl, pr);
    { // 64 full-scale hard-left tracks: the sum (about 64) must reach the output without an internal clip
        GraphSpec g; g.master = 1.0f;
        for (int i = 0; i < 64; ++i) g.tracks.push_back (track (("t" + std::to_string (i)).c_str(), 1.0f, -1.0f, { dc (0, 100000, 1.0f) }));
        Engine e; e.setSampleRate (48000.0);
        Controller c (e);
        CHECK (c.setGraph (g).empty(), "64 track graph");
        c.play (0);
        Out o = renderAll (e, 1024, 256);
        double ref = 0; for (int i = 0; i < 64; ++i) ref += (double) (1.0f * pl);
        CHECK (std::isfinite (o.l[700]) && std::fabs ((double) o.l[700] - (double) (float) ref) < 1.0e-6, "64 x full scale matches the double reference, no internal clip");
        CHECK (o.l[700] > 63.0f, "sum exceeds 1.0 (headroom kept until the output)");
    }
    { // a tiny signal first, then +1 x31 and -1 x31: a float accumulator loses it (1 + 1e-9 == 1), a double one keeps it
        GraphSpec g; g.master = 1.0f;
        g.tracks.push_back (track ("tiny", 1.0f, 0.0f, { dc (0, 100000, 1.0e-9f) }));
        for (int i = 0; i < 31; ++i) g.tracks.push_back (track (("p" + std::to_string (i)).c_str(), 1.0f, 0.0f, { dc (0, 100000, 1.0f) }));
        for (int i = 0; i < 31; ++i) { auto t = track (("n" + std::to_string (i)).c_str(), 1.0f, 0.0f, { dc (0, 100000, 1.0f) }); t.invert = true; g.tracks.push_back (t); }
        Engine e; e.setSampleRate (48000.0);
        Controller c (e);
        CHECK (c.setGraph (g).empty(), "cancellation graph");
        c.play (0);
        Out o = renderAll (e, 1024, 256);
        float cl = 0, cr = 0; panGains (0.0f, cl, cr);
        const double ref = (double) (1.0e-9f * cl);
        CHECK (ref > 0 && std::fabs ((double) o.l[700] - ref) < ref * 1.0e-3, "tiny signal survives 62 cancelling full-scale tracks");
    }
}

// ---- MX-0 cp2: denormal protection ----
static double medianUs (std::vector<double> v)
{
    if (v.empty()) return 0.0;
    std::nth_element (v.begin(), v.begin() + (long) v.size() / 2, v.end());
    return v[v.size() / 2];
}

static void testDenormals()
{
    std::printf ("MX-0 cp2: denormal protection (FTZ/DAZ scope, reverb + filter tail timing, identical output)\n");
    { // the scope flushes denormals and restores the caller's state
#if MM_HAS_MXCSR
        volatile float tiny = 1.0e-38f;
        volatile float before = tiny * 0.25f;
        CHECK (before != 0.0f, "premise: without the scope 1e-38 * 0.25 is a denormal, not zero");
        {
            mmdsp::ScopedNoDenormals g;
            volatile float inside = tiny * 0.25f;
            CHECK (inside == 0.0f, "inside the scope the denormal is flushed to zero");
        }
        volatile float after = tiny * 0.25f;
        CHECK (after != 0.0f, "the caller's floating point state is restored");
#endif
    }
    using mmdsp::FxType;
    auto fx = [] (FxType t, float a, float b, float c) {
        InsertSpec s; s.type = (uint8_t) t; s.mix = 1.0f;
        mmdsp::defaultParams (t, s.p.data()); s.p[0] = a; s.p[1] = b; s.p[2] = c;
        return s;
    };
    auto run = [&] (bool guard, std::vector<double>& early, std::vector<double>& tail) {
        GraphSpec g; g.master = 1.0f;
        g.tracks.push_back (track ("a", 1.0f, 0.0f, { click (0, 0.9f) }));
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        e.denormalGuard.store (guard);
        CHECK (c.setGraph (g).empty(), "denormal graph");
        CHECK (c.setInsert ("a", 0, fx (FxType::Reverb, 0.9f, 0.1f, 1.0f)).empty(), "reverb insert");
        CHECK (c.setInsert ("a", 1, fx (FxType::LowPass, 400.0f, 48.0f, 0.0f)).empty(), "low pass insert");
        c.play (0);
        Out o; const int block = 256, blocks = 48000 * 60 / block; // 60 s: the tail decays through the denormal range
        o.l.resize ((size_t) block * blocks); o.r.resize (o.l.size());
        for (int b = 0; b < blocks; ++b)
        {
            const auto t0 = std::chrono::steady_clock::now();
            e.render (o.l.data() + (size_t) b * block, o.r.data() + (size_t) b * block, block);
            const double us = std::chrono::duration<double, std::micro> (std::chrono::steady_clock::now() - t0).count();
            if (b < 100) early.push_back (us); else if (b > blocks - 400) tail.push_back (us);
        }
        return o;
    };
    std::vector<double> earlyOn, tailOn, earlyOff, tailOff;
    Out on = run (true, earlyOn, tailOn);
    Out off = run (false, earlyOff, tailOff);
    double worst = 0.0;
    for (size_t i = 0; i < on.l.size(); ++i) worst = std::max (worst, (double) std::fabs (on.l[i] - off.l[i]));
    for (size_t i = 0; i < on.r.size(); ++i) worst = std::max (worst, (double) std::fabs (on.r[i] - off.r[i]));
    bool finite = true; for (float v : on.l) if (! std::isfinite (v)) finite = false;
    std::printf ("  median block us: guard on early %.1f tail %.1f | guard off early %.1f tail %.1f; max |on-off| %.3g\n",
                 medianUs (earlyOn), medianUs (tailOn), medianUs (earlyOff), medianUs (tailOff), worst);
    CHECK (finite, "protected output is finite");
    CHECK (worst < 1.0e-20, "output is identical with and without the guard (differences only below audibility, < 1e-20)");
    // Wall-clock budget: opt-in (MM_RT_TIMING=1, quiet PC / soak jobs); the timings above always print.
    const bool spikeOk = medianUs (tailOn) < std::max (3.0 * medianUs (earlyOn), 50.0);
    if (timingStrict()) CHECK (spikeOk, "no CPU spike in the decaying tail with the guard on");
    else if (! spikeOk) std::printf ("  WARN: CPU spike in the decaying tail with the guard on; benchmark only (MM_RT_TIMING=1 makes it fail)\n");
}

// ---- MX-0 cp3: parameter smoothing (gain, pan, master glide at 1/kSlewSamples per sample; sends change via the 128-sample swap crossfade) ----
static void testSmoothing()
{
    std::printf ("MX-0 cp3: parameter smoothing (step change of gain, pan, master, send level: bounded ramp, no discontinuity)\n");
    const int frames = 4096, block = 128, at = 2048;
    const double slew = 1.0 / (double) kSlewSamples;
    auto run = [&] (GraphSpec g, const std::function<void (Controller&)>& change, const std::function<void (Controller&)>& swapIn = {}) {
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (g).empty(), "smoothing graph");
        c.play (0);
        return renderAll (e, frames, block, [&] (int f) { if (f == at) { if (change) change (c); if (swapIn) swapIn (c); } });
    };
    const double c0 = 0.5 * 0.70710678;
    { // fader 1.0 -> 0.2: a linear ramp of 1/256 per sample (x source level), complete after 0.8 * 256 samples, then flat
        GraphSpec g; g.tracks.push_back (track ("a", 1.0f, 0.0f, { dc (0, 100000, 0.5f) }));
        Out o = run (g, [] (Controller& c) { ParamUpdate u; u.gain = 0.2f; c.setTrack ("a", u); });
        CHECK (std::fabs (o.l[at - 1] - c0) < 1e-6, "level before the change");
        CHECK (maxStep (o.l, 0, frames) <= c0 * slew * 1.001 + 1e-7, "gain step: no sample-to-sample jump above the slew rate");
        CHECK (maxStep (o.l, 0, frames) > c0 * slew * 0.5, "gain step: actually ramps (not frozen)");
        CHECK (std::fabs (o.l[at + 256] - c0 * 0.2) < 1e-6 && std::fabs (o.l[frames - 1] - c0 * 0.2) < 1e-6, "gain step: reaches the target within 256 samples");
    }
    { // pan hard left -> hard right: the left channel falls smoothly, bounded by the pan law slope
        GraphSpec g; g.tracks.push_back (track ("a", 1.0f, -1.0f, { dc (0, 100000, 0.5f) }));
        Out o = run (g, [] (Controller& c) { ParamUpdate u; u.pan = 1.0f; c.setTrack ("a", u); });
        const double bound = 0.5 * (3.14159265 / 4.0) * 2.0 * slew + 1e-6; // d(cos(pi/4 (p+1)))/dp <= pi/4, p moves 2 per 512 samples
        CHECK (maxStep (o.l, 0, frames) <= 0.5 * (3.14159265 / 4.0) * slew * 1.01 + 1e-7 && maxStep (o.r, 0, frames) <= bound, "pan step: bounded ramp, no jump");
        CHECK (std::fabs (o.l[frames - 1]) < 1e-6 && std::fabs (o.r[frames - 1] - 0.5) < 1e-6, "pan step: ends hard right");
    }
    { // master 1.0 -> 0.0 through the same glide
        GraphSpec g; g.tracks.push_back (track ("a", 1.0f, 0.0f, { dc (0, 100000, 0.5f) }));
        Out o = run (g, [] (Controller&) {}, [&] (Controller& c) { c.setMaster (0.0f); });
        CHECK (maxStep (o.l, 0, frames) <= c0 * slew * 1.001 + 1e-7 && std::fabs (o.l[frames - 1]) < 1e-9, "master step: bounded ramp to silence");
    }
    { // send level 1.0 -> 0.0 (a graph swap): the 128-sample crossfade bounds the jump
        GraphSpec g; auto a = track ("a", 1.0f, 0.0f, { dc (0, 100000, 0.5f) }); a.sends.push_back ({ "aux", 1.0f, true }); g.tracks.push_back (a); g.tracks.push_back (track ("aux", 1.0f, 0.0f, {}));
        GraphSpec g2 = g; g2.tracks[0].sends[0].level = 0.0f;
        Out o = run (g, [&] (Controller& c) { CHECK (c.setGraph (g2).empty(), "send swap"); });
        CHECK (std::fabs (o.l[at - 1] - 2.0 * c0) < 1e-6 && std::fabs (o.l[frames - 1] - c0) < 1e-6, "send levels before and after");
        CHECK (maxStep (o.l, 0, frames) <= c0 / (double) kCrossfadeSamples * 1.01 + 1e-7, "send change: bounded by the crossfade, no click");
    }
}

// ---- MX-0 cp4: click-free mute / solo / bypass / insert add-remove ----
static void testSwitchesClickFree()
{
    std::printf ("MX-0 cp4: mute, solo, insert bypass, insert add and remove are click-free (discontinuity detector)\n");
    using mmdsp::FxType;
    auto lowPass = [] (float hz, bool bypass) {
        InsertSpec s; s.type = (uint8_t) FxType::LowPass; s.mix = 1.0f; s.bypass = bypass;
        mmdsp::defaultParams (FxType::LowPass, s.p.data()); s.p[0] = hz; s.p[1] = 48;
        return s;
    };
    GraphSpec g; g.master = 1.0f;
    g.tracks.push_back (track ("a", 1.0f, 0.0f, { sine (0, 400000, 3000.0f, 0.5f) }));
    g.tracks.push_back (track ("b", 1.0f, 0.0f, { sine (0, 400000, 1700.0f, 0.3f) }));
    Engine e; e.setSampleRate (48000.0); Controller c (e);
    CHECK (c.setGraph (g).empty(), "switch graph");
    c.play (0);
    const int frames = 96000;
    const Out o = renderAll (e, frames, 128, [&] (int f) {
        if (f == 8000) { ParamUpdate u; u.mute = true; c.setTrack ("b", u); }
        if (f == 16000) { ParamUpdate u; u.mute = false; c.setTrack ("b", u); }
        if (f == 24000) { ParamUpdate u; u.solo = true; c.setTrack ("a", u); }
        if (f == 32000) { ParamUpdate u; u.solo = false; c.setTrack ("a", u); }
        if (f == 40000) c.setInsert ("a", 0, lowPass (300.0f, false)); // add
        if (f == 48000) c.setInsert ("a", 0, lowPass (300.0f, true));  // bypass on
        if (f == 56000) c.setInsert ("a", 0, lowPass (300.0f, false)); // bypass off
        if (f == 64000) { InsertSpec none; none.type = 0; c.setInsert ("a", 0, none); } // remove
    });
    const float natural = maxStep (o.l, 2000, 7000);
    CHECK (natural > 0.05f, "premise: the program is audible");
    // A 1/256 per-sample level glide of a signal of peak P adds at most about P/256 to a step; the detector allows the program's own
    // steepest step plus a 5 percent margin. A hard switch would jump by up to the whole level (about 0.8 x 0.5).
    float worst = 0.0f; size_t at = 0;
    for (size_t i = 1; i < (size_t) frames; ++i) { const float d = std::fabs (o.l[i] - o.l[i - 1]); if (d > worst) { worst = d; at = i; } }
    std::printf ("  steepest step %.4f at %zu (program's own %.4f)\n", worst, at, natural);
    CHECK (worst <= natural * 1.05f, "no click at any mute / solo / bypass / insert add / insert remove");
    float tail = 0.0f; for (size_t i = 70000; i < 90000; ++i) tail = std::max (tail, std::fabs (o.l[i]));
    CHECK (tail > 0.3f, "after removal the dry signal is fully back");
}

// ---- MX-0 cp5: bad-output guard per node, output sanitising, DC offset protection ----
static void testBadOutputGuard()
{
    std::printf ("MX-0 cp5: NaN node is muted with a notice, output stays finite; DC offset is removed\n");
    using mmdsp::FxType;
    const int64_t frames = kPageFrames * 64, nanAt = kPageFrames + 100;
    ClipStore store;
    CHECK (store.load (1, frames).empty(), "nan clip loads");
    std::vector<float> data ((size_t) frames * 2, 0.25f);
    data[(size_t) nanAt * 2] = std::numeric_limits<float>::quiet_NaN();
    data[(size_t) nanAt * 2 + 1] = std::numeric_limits<float>::infinity();
    CHECK (store.write (1, 0, frames, data.data()).empty() && store.end (1, frames).empty(), "nan clip streamed");
    auto nanClip = [&] { Clip c; c.source = Source::Audio; c.handle = 1; c.start = 0; c.length = frames; return c; };
    auto allFinite = [] (const Out& o) { for (size_t i = 0; i < o.l.size(); ++i) if (! std::isfinite (o.l[i]) || ! std::isfinite (o.r[i])) return false; return true; };
    InsertSpec lp; lp.type = (uint8_t) FxType::LowPass; lp.mix = 1.0f; mmdsp::defaultParams (FxType::LowPass, lp.p.data()); lp.p[0] = 2000.0f; lp.p[1] = 48;
    { // node guard: track "a" (with an insert) is fed a NaN, track "b" must keep playing
        GraphSpec g; g.tracks.push_back (track ("a", 1.0f, 0.0f, { nanClip() })); g.tracks.push_back (track ("b", 1.0f, 0.0f, { dc (0, 100000, 0.4f) }));
        Engine e; e.setSampleRate (48000.0); Controller c (e); c.store = &store;
        CHECK (c.setGraph (g).empty(), "guard graph");
        CHECK (c.setInsert ("a", 0, lp).empty(), "insert on a");
        c.play (0);
        const Out o = renderAll (e, (int) frames, 128);
        CHECK (allFinite (o), "output stays finite with a NaN/Inf node");
        CHECK (e.stats().nodeFaults == 1 && e.nodeFaulted (0), "the faulty node was muted once and reported");
        float peak = 0.0f; for (size_t i = 30000; i < 40000; ++i) peak = std::max (peak, std::fabs (o.l[i]));
        CHECK (std::fabs (peak - 0.4f * 0.70710678f) < 1e-4f, "the other track plays on unharmed after the fault");
        c.setInsert ("a", 0, lp); // control thread re-sets the chain: fault cleared, state flushed
        CHECK (! e.nodeFaulted (0), "re-setting the insert clears the fault");
    }
    { // output stage alone: no insert, so the NaN reaches the output sanitiser
        GraphSpec g; g.tracks.push_back (track ("a", 1.0f, 0.0f, { nanClip() }));
        Engine e; e.setSampleRate (48000.0); Controller c (e); c.store = &store;
        CHECK (c.setGraph (g).empty(), "plain guard graph");
        c.play (0);
        const Out o = renderAll (e, (int) frames, 128);
        CHECK (allFinite (o) && e.stats().outputFaults >= 1, "output sanitiser removes NaN/Inf and counts it");
    }
    { // DC offset: a constant 0.5 decays to ~0 with the protection on, stays exact with it off
        for (int on = 0; on < 2; ++on)
        {
            GraphSpec g; g.tracks.push_back (track ("a", 1.0f, 0.0f, { dc (0, 400000, 0.5f) }));
            Engine e; e.setSampleRate (48000.0); e.dcBlock.store (on == 1); Controller c (e);
            CHECK (c.setGraph (g).empty(), "dc graph");
            c.play (0);
            const Out o = renderAll (e, 96000, 128);
            const float tail = std::fabs (o.l[95000]);
            if (on) CHECK (tail < 1e-3f, "DC removed from the output");
            else CHECK (std::fabs (tail - 0.5f * 0.70710678f) < 1e-5f, "without the protection levels are exact");
        }
    }
}

// ---- MX-0 cp6: null tests (offline == real-time is covered by testRoutingOfflineParity) ----
static void testNullTests()
{
    std::printf ("MX-0 cp6: null tests (inverted copy cancels, gain and pan law exact)\n");
    { // a track and its polarity-inverted copy cancel to exactly zero
        GraphSpec g;
        g.tracks.push_back (track ("a", 1.0f, 0.3f, { sine (0, 100000, 997.0f, 0.7f) }));
        auto b = track ("b", 1.0f, 0.3f, { sine (0, 100000, 997.0f, 0.7f) }); b.invert = true;
        g.tracks.push_back (b);
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (g).empty(), "null graph");
        c.play (0);
        const Out o = renderAll (e, 48000, 256);
        float worst = 0.0f; for (size_t i = 0; i < o.l.size(); ++i) worst = std::max ({ worst, std::fabs (o.l[i]), std::fabs (o.r[i]) });
        CHECK (worst == 0.0f, "inverted copy cancels exactly");
    }
    { // gain x constant-power pan law on a DC source: L = amp * gain * cos(pi/4 (pan+1)), R = ... sin(...)
        const float pans[] = { -1.0f, -0.5f, 0.0f, 0.5f, 1.0f };
        for (float pan : pans)
        {
            GraphSpec g; g.tracks.push_back (track ("a", 0.5f, pan, { dc (0, 100000, 0.8f) }));
            Engine e; e.setSampleRate (48000.0); Controller c (e);
            CHECK (c.setGraph (g).empty(), "law graph");
            c.play (0);
            const Out o = renderAll (e, 2048, 128);
            const double a = (pan + 1.0) * 0.78539816339744830962;
            CHECK (std::fabs (o.l[2047] - 0.8 * 0.5 * std::cos (a)) < 1e-6 && std::fabs (o.r[2047] - 0.8 * 0.5 * std::sin (a)) < 1e-6, "gain and pan law exact");
        }
    }
}

// ---- MU-7b: metronome click source ----
static void testMetronomeClicks()
{
    std::printf ("MU-7b: clicks at the planned samples across a tempo change, block-size independent, off without a list, bad list refused\n");
    // 120 bpm (24000 samples per beat) then 240 bpm (12000): the planner hands native integer samples only.
    const int64_t at[] = { 0, 24000, 48000, 60000, 72000, 84000 };
    GraphSpec g;
    for (int i = 0; i < 6; ++i) g.clicks.push_back ({ at[i], (uint8_t) (i == 0 ? 0 : (i % 2 ? 1 : 2)) });
    g.tracks.push_back (track ("a", 1.0f, 0.0f, {}));
    auto run = [&] (int block, const GraphSpec& spec)
    {
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (spec).empty(), "click graph");
        c.play (0);
        return renderAll (e, 96000, block);
    };
    const Out o64 = run (64, g), o480 = run (480, g), o1024 = run (1024, g);
    CHECK (o64.l == o480.l && o64.l == o1024.l && o64.r == o1024.r, "clicks identical at blocks 64/480/1024");
    for (int i = 0; i < 6; ++i)
    {
        const int64_t s = at[i];
        int64_t firstNonZero = -1;
        for (int64_t p = std::max<int64_t> (0, s - 2000); p < std::min<int64_t> (96000, s + 200); ++p)
            if (std::fabs (o64.l[(size_t) p]) > 1e-9) { firstNonZero = p; break; }
        // sin(0) = 0 at the onset sample itself, so the first audible sample is the next one
        CHECK (firstNonZero == s + 1, "click starts at the planned sample");
        CHECK (o64.l[(size_t) s] == 0.0 && o64.l[(size_t) s + 1] != 0.0 && o64.l[(size_t) s + 1] == o64.r[(size_t) s + 1], "click is centred");
    }
    { // silence between clicks (the last burst has ended 25 ms after its sample)
        const int64_t gapStart = 24000 + 1300, gapEnd = 48000;
        double peak = 0.0;
        for (int64_t p = gapStart; p < gapEnd; ++p) peak = std::max (peak, (double) std::fabs (o64.l[(size_t) p]));
        CHECK (peak == 0.0, "silent between clicks");
    }
    { // accent louder than a beat louder than a subdivision
        auto peakAt = [&] (int64_t s) { double m = 0; for (int64_t p = s; p < s + 1200; ++p) m = std::max (m, (double) std::fabs (o64.l[(size_t) p])); return m; };
        CHECK (peakAt (0) > peakAt (24000) && peakAt (24000) > peakAt (48000), "three levels");
    }
    { GraphSpec n; n.tracks = g.tracks; const Out o = run (128, n); double m = 0; for (double v : o.l) m = std::max (m, std::fabs (v)); CHECK (m == 0.0, "no clicks without a list"); }
    { // locate into the middle of a burst plays its tail; clicks before the window do not leak
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (g).empty(), "locate graph");
        c.locate (24500);
        c.play (0);
        const Out o = renderAll (e, 200, 64);
        double m = 0; for (double v : o.l) m = std::max (m, std::fabs (v));
        CHECK (m > 0.0, "tail of the burst is heard after a locate");
    }
    { GraphSpec b = g; std::swap (b.clicks[1], b.clicks[2]); Engine e; e.setSampleRate (48000.0); Controller c (e); CHECK (! c.setGraph (b).empty(), "unsorted clicks refused"); }
    { GraphSpec b = g; b.clicks[0].level = 3; Engine e; e.setSampleRate (48000.0); Controller c (e); CHECK (! c.setGraph (b).empty(), "bad click level refused"); }
    { GraphSpec b = g; b.clickGain = 2.0f; Engine e; e.setSampleRate (48000.0); Controller c (e); CHECK (! c.setGraph (b).empty(), "bad click gain refused"); }
}

// ---- MX-4: project pan law ----
static void testPanLaws()
{
    std::printf ("MX-4: pan law 0/-3/-4.5/-6 dB: endpoints, centre, interior, default bit-exact, live swap, bad law refused\n");
    const double pi2 = 1.5707963267948966;
    const float pans[] = { -1.0f, -0.5f, 0.0f, 0.25f, 1.0f };
    auto reference = [&] (int law, double pan, double& l, double& r)
    {
        const double u = (pan + 1.0) * 0.5, cl = std::cos (u * pi2), cr = std::sin (u * pi2);
        if (law == 0) { l = cl * std::sqrt (2.0); r = cr * std::sqrt (2.0); }
        else if (law == 1) { l = cl; r = cr; }
        else if (law == 2) { l = std::sqrt (cl * (1.0 - u)); r = std::sqrt (cr * u); }
        else { l = 1.0 - u; r = u; }
    };
    for (int law = 0; law < 4; ++law)
        for (float pan : pans)
        {
            GraphSpec g; g.panLaw = (uint8_t) law; g.tracks.push_back (track ("a", 1.0f, pan, { dc (0, 100000, 0.5f) }));
            Engine e; e.setSampleRate (48000.0); Controller c (e);
            CHECK (c.setGraph (g).empty(), "pan law graph");
            c.play (0);
            const Out o = renderAll (e, 2048, 128);
            double rl = 0.0, rr = 0.0; reference (law, pan, rl, rr);
            CHECK (std::fabs (o.l[2047] - 0.5 * rl) < 1e-6 && std::fabs (o.r[2047] - 0.5 * rr) < 1e-6, "pan law matches the reference");
        }
    { // centre levels in dB: 0, -3.01, -4.5, -6.02 (the -4.5 centre is exactly the geometric mean)
        const double centreDb[] = { 0.0, -3.0103, -4.5154, -6.0206 };
        for (int law = 0; law < 4; ++law)
        {
            float l = 0, r = 0; panGains (0.0f, l, r, (uint8_t) law);
            CHECK (std::fabs (20.0 * std::log10 ((double) l) - centreDb[law]) < 0.01 && std::fabs (l - r) < 1e-6f, "centre level");
        }
    }
    { // the default law is bit-exact with the pre-MX-4 formula
        for (float pan : pans)
        {
            float l = 0, r = 0; panGains (pan, l, r);
            const double a = ((double) pan + 1.0) * 0.78539816339744830962;
            CHECK (l == (float) std::cos (a) && r == (float) std::sin (a), "default law unchanged");
        }
    }
    { // a graph swap with another law while playing: the new law is in force afterwards (no stale gains)
        GraphSpec g; g.tracks.push_back (track ("a", 1.0f, 0.0f, { dc (0, 400000, 0.5f) }));
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (g).empty(), "law swap first graph");
        c.play (0);
        renderAll (e, 1024, 128);
        g.panLaw = 3;
        CHECK (c.setGraph (g).empty(), "law swap second graph");
        const Out o = renderAll (e, 8192, 128);
        CHECK (std::fabs (o.l[8191] - 0.25) < 1e-6 && std::fabs (o.r[8191] - 0.25) < 1e-6, "swapped law applies");
    }
    { GraphSpec g; g.panLaw = 4; Engine e; e.setSampleRate (48000.0); Controller c (e); CHECK (! c.setGraph (g).empty(), "unknown pan law refused"); }
}

// ---- R12b surround master: stereo untouched, 5.1 placement before and after the fold, workers parity, no allocation ----
static void testSurroundMaster()
{
    std::printf ("R12b: surround master: stereo bit-identical with panner data and a swap crossfade; 5.1 placement + fold; workers; no alloc\n");
    auto withPan = [] (GraphSpec g, double az)
    {
        for (auto& t : g.tracks) { t.surroundPan.azimuth = az; t.surroundPan.spread = 0.3; t.surroundPan.lfe = 0.7; }
        return g;
    };
    { // stereo master: panner data on every track changes nothing, including a timed swap + crossfade, at several block sizes
        for (int block : { 64, 300, 1024 })
        {
            auto run = [&] (bool pan)
            {
                GraphSpec g = fixtureGraph();
                if (pan) g = withPan (g, -110.0);
                GraphSpec g2 = g; g2.tracks[0].clips[0] = sine (0, 20000, 550.0f, 0.25f);
                Engine e; e.setSampleRate (48000.0); Controller c (e);
                CHECK (c.setGraph (g).empty(), "stereo graph");
                c.play (0);
                return renderAll (e, 12000, block, [&] (int f) { if (f == 4096 - (4096 % block)) CHECK (c.setGraph (g2).empty(), "swap"); });
            };
            CHECK (same (run (false), run (true)), "stereo output bit-identical with surround panner data present");
        }
    }
    const float post = 0.5f * 0.70710678f; // dc 0.5, centre pan (-3 dB law): each side of the post-fader pair
    auto render51 = [&] (double az, double lfe, int workers, Out* out, double probe[6])
    {
        GraphSpec g; g.masterFormat = 2; // 5.1: L R C LFE Ls Rs
        TrackSpec t = track ("a", 1.0f, 0.0f, { dc (0, 100000, 0.5f) });
        t.surroundPan.azimuth = az; t.surroundPan.width = 0.0; t.surroundPan.lfe = lfe;
        g.tracks.push_back (t);
        if (workers > 0) g.tracks.push_back (track ("b", 1.0f, 0.0f, { dc (0, 100000, 0.0f) })); // a second node: a parallel level
        Engine e; e.setSampleRate (48000.0);
        if (workers > 0) CHECK (e.setWorkerHost (std::make_unique<GraphWorkers> (e, workers, false)), "pool installed");
        Controller c (e);
        CHECK (c.setGraph (g).empty(), "5.1 graph accepted");
        c.play (0);
        const long a0 = gAllocs.load();
        gWorkerGuard.store (true);
        *out = renderAll (e, 2048, 128);
        gWorkerGuard.store (false);
        CHECK (gAllocs.load() == a0, "no allocation while rendering a surround master");
        if (probe != nullptr) for (int ch = 0; ch < 6; ++ch) probe[ch] = e.wideProbe (ch, 127);
    };
    const auto z = [] (double v) { return std::fabs (v) < 1e-9; }; // cos(pi/2) leaves ~6e-17 on the neighbour speaker
    { // azimuth 30 = the L speaker: energy on L only before the fold; folded L = both inputs at gain 1, R silent
        Out o; double p[6] {};
        render51 (30.0, 0.0, 0, &o, p);
        CHECK (std::fabs (p[0] - 2.0 * post) < 1e-6 && z (p[1]) && z (p[2]) && z (p[3]) && z (p[4]) && z (p[5]), "5.1 az 30: wide L only");
        CHECK (std::fabs (o.l[2047] - 2.0 * post) < 1e-6 && z (o.r[2047]), "5.1 az 30: folded to L");
    }
    { // azimuth 0 = C: folded to both sides at -3 dB
        Out o; double p[6] {};
        render51 (0.0, 0.0, 0, &o, p);
        CHECK (std::fabs (p[2] - 2.0 * post) < 1e-6 && z (p[0]) && z (p[1]), "5.1 az 0: wide C only");
        CHECK (std::fabs (o.l[2047] - 2.0 * post * 0.70710678) < 1e-6 && std::fabs (o.r[2047] - 2.0 * post * 0.70710678) < 1e-6, "5.1 az 0: C folded -3 dB to both");
    }
    { // azimuth -110 = Rs: folded to R at -3 dB; LFE send lands on the LFE row and is dropped by the fold
        Out o; double p[6] {};
        render51 (-110.0, 1.0, 0, &o, p);
        CHECK (std::fabs (p[5] - 2.0 * post) < 1e-6 && std::fabs (p[3] - post) < 1e-6 && z (p[0]) && z (p[4]), "5.1 az -110: wide Rs + LFE send");
        CHECK (z (o.l[2047]) && std::fabs (o.r[2047] - 2.0 * post * 0.70710678) < 1e-6, "5.1 az -110: Rs folded to R, LFE dropped");
    }
    { // the parallel join gives the same output as one thread
        Out a, b; render51 (75.0, 0.2, 0, &a, nullptr); render51 (75.0, 0.2, 2, &b, nullptr);
        double worst = 0.0;
        for (size_t i = 0; i < a.l.size(); ++i) worst = std::max ({ worst, (double) std::fabs (a.l[i] - b.l[i]), (double) std::fabs (a.r[i] - b.r[i]) });
        CHECK (worst == 0.0, "surround master: workers bit-identical with one thread");
    }
    { // format swaps while playing (5.1 -> stereo -> 5.1): after each crossfade the output equals a fresh engine's
        GraphSpec g; g.masterFormat = 2;
        TrackSpec t = track ("a", 1.0f, 0.0f, { dc (0, 400000, 0.5f) }); t.surroundPan.azimuth = 30.0; t.surroundPan.width = 0.0;
        g.tracks.push_back (t);
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (g).empty(), "swap 5.1");
        c.play (0);
        renderAll (e, 1024, 128);
        GraphSpec s = g; s.masterFormat = 0;
        CHECK (c.setGraph (s).empty(), "swap stereo");
        Out o = renderAll (e, 1024, 128);
        CHECK (std::fabs (o.l[1023] - post) < 1e-6 && std::fabs (o.r[1023] - post) < 1e-6, "stereo again after the swap");
        CHECK (c.setGraph (g).empty(), "swap 5.1 again");
        o = renderAll (e, 1024, 128);
        CHECK (std::fabs (o.l[1023] - 2.0 * post) < 1e-6 && z (o.r[1023]), "5.1 again: snapped to its targets");
    }
    { GraphSpec g; g.masterFormat = 5; Engine e; e.setSampleRate (48000.0); Controller c (e); CHECK (! c.setGraph (g).empty(), "unknown master format refused"); }
}

// ---- IMM-objects: a track feeding an object reaches the wide master only through the object's matrix (kernel = surround law x level) ----
static void testObjects()
{
    std::printf ("IMM-objects: object matrix = surround law x distance/gain; replaces the track's own pan term; refusals; no alloc\n");
    const float post = 0.5f * 0.70710678f;
    { // kernel: constant power per source column scales exactly by the level
        mmobject::Object o; o.azimuth = 50.0; o.elevation = 0.0; o.distance = 2.0; o.size = 0.25; o.gainDb = -6.0;
        double g[mmsurround::kMaxGains];
        CHECK (mmobject::matrixOf (mmsurround::Format::S51, o, 2, g) == 6, "5.1 matrix has 6 destinations");
        double p0 = 0.0; for (int d = 0; d < 6; ++d) p0 += g[d * 2] * g[d * 2];
        const double k = mmobject::level (o);
        CHECK (std::fabs (k - 0.5 * std::pow (10.0, -6.0 / 20.0)) < 1e-12, "level = 1/distance * gain");
        CHECK (std::fabs (p0 - k * k) < 1e-9, "constant power: column power equals level squared");
        CHECK (mmobject::matrixOf (mmsurround::Format::Stereo, o, 2, g) == 0, "stereo master: no object matrix");
        o.distance = 0.1;
        CHECK (std::fabs (mmobject::level (o) - std::pow (10.0, -6.0 / 20.0)) < 1e-12, "distance under 1 never raises the level");
    }
    auto render = [&] (const ObjectSpec* os, double probe[6])
    {
        GraphSpec g; g.masterFormat = 2;
        TrackSpec t = track ("a", 1.0f, 0.0f, { dc (0, 100000, 0.5f) });
        t.surroundPan.azimuth = -90.0; // would put the signal on the right if the track's own term were not replaced
        g.tracks.push_back (t);
        if (os != nullptr) g.objects.push_back (*os);
        Engine e; e.setSampleRate (48000.0);
        Controller c (e);
        CHECK (c.setGraph (g).empty(), "graph with objects accepted");
        c.play (0);
        const long a0 = gAllocs.load();
        const Out out = renderAll (e, 2048, 128);
        CHECK (gAllocs.load() == a0, "no allocation while rendering objects");
        (void) out;
        for (int ch = 0; ch < 6; ++ch) probe[ch] = e.wideProbe (ch, 127);
    };
    ObjectSpec os; os.id = "o1"; os.track = "a"; os.object.azimuth = 30.0; os.object.distance = 2.0; os.object.size = 0.0; os.object.gainDb = 0.0;
    double g[mmsurround::kMaxGains];
    mmobject::matrixOf (mmsurround::Format::S51, os.object, 2, g);
    double p[6] {};
    render (&os, p);
    for (int ch = 0; ch < 6; ++ch) CHECK (std::fabs (p[ch] - post * (g[ch * 2] + g[ch * 2 + 1])) < 1e-6, "wide master = object matrix applied to the post-fader pair");
    ObjectSpec distant = os; distant.object.distance = 100.0;
    double q[6] {};
    render (&distant, q);
    double sp = 0.0, sq = 0.0; for (int ch = 0; ch < 6; ++ch) { sp += p[ch] * p[ch]; sq += q[ch] * q[ch]; }
    CHECK (sq > 0.0 && std::fabs (std::sqrt (sq / sp) - 0.01 / 0.5) < 1e-6, "distance 100 vs 2: level ratio 0.02");
    { GraphSpec bad; bad.tracks.push_back (track ("a", 1.0f, 0.0f, { dc (0, 100, 0.5f) })); bad.objects.push_back (os);
      Engine e; e.setSampleRate (48000.0); Controller c (e); CHECK (! c.setGraph (bad).empty(), "objects need a wide master"); }
    { GraphSpec bad; bad.masterFormat = 2; bad.tracks.push_back (track ("a", 1.0f, 0.0f, { dc (0, 100, 0.5f) })); ObjectSpec o2 = os; o2.track = "nope"; bad.objects.push_back (o2);
      Engine e; e.setSampleRate (48000.0); Controller c (e); CHECK (! c.setGraph (bad).empty(), "object track must exist"); }
    { GraphSpec bad; bad.masterFormat = 2; bad.tracks.push_back (track ("a", 1.0f, 0.0f, { dc (0, 100, 0.5f) })); ObjectSpec o2 = os; o2.object.elevation = 91.0; bad.objects.push_back (o2);
      Engine e; e.setSampleRate (48000.0); Controller c (e); CHECK (! c.setGraph (bad).empty(), "object value out of range refused"); }
}

// ---- R12b surround lanes: an azimuth lane moves a 5.1 source from L to R; live == offline; no allocation; refusals ----
static void testSurroundLanes()
{
    std::printf ("R12b: surround lanes: azimuth lane L -> R on a 5.1 master (fold: left then right), live = offline, no alloc\n");
    const float post = 0.5f * 0.70710678f;
    GraphSpec g; g.masterFormat = 2;
    TrackSpec t = track ("a", 1.0f, 0.0f, { dc (0, 100000, 0.5f) });
    t.surroundPan.width = 0.0; // both inputs at the azimuth
    g.tracks.push_back (t);
    AutomationSpec s; s.gen = 1;
    AutomationSpec::Lane az; az.track = "a"; az.kind = AutoKind::SurroundAzimuth;
    az.at = { 0, 4000, 20000 }; az.v = { 210.0 / 360.0, 210.0 / 360.0, 150.0 / 360.0 }; az.hold = { 0, 0, 0 }; // +30 (L) -> -30 (R)
    s.lanes = { az };
    const int frames = 40000;
    Engine e; e.setSampleRate (48000.0); Controller c (e);
    CHECK (c.setGraph (g).empty(), "5.1 graph accepted");
    int applied = -1, ignored = -1;
    CHECK (c.setAutomation (s, &applied, &ignored).empty() && applied == 1 && ignored == 0, "azimuth lane applied");
    c.play (0);
    const long a0 = gAllocs.load();
    const Out live = renderAll (e, frames, 256);
    CHECK (gAllocs.load() == a0, "no allocation while rendering surround lanes");
    CHECK (std::fabs (live.l[3000] - 2.0 * post) < 1e-6 && std::fabs (live.r[3000]) < 1e-6, "before the move: folded to L");
    CHECK (std::fabs (live.r[frames - 1] - 2.0 * post) < 1e-6 && std::fabs (live.l[frames - 1]) < 1e-6, "after the move: folded to R");
    CHECK (live.l[12000] > 0.01f && live.r[12000] > 0.01f, "mid-move: both sides (through the front)");
    float jump = 0.0f;
    for (int i = 1; i < frames; ++i) jump = std::max ({ jump, std::fabs (live.l[(size_t) i] - live.l[(size_t) i - 1]), std::fabs (live.r[(size_t) i] - live.r[(size_t) i - 1]) });
    CHECK (jump < 1.0e-3f, "the move is smooth (per-segment read, ramped)");

    // The gains are linear between knots on a fixed 64-frame timeline grid, so the block size changes only float rounding; the
    // export (4096-frame chunks) equals live at block 4096 exactly.
    auto renderAt = [&] (int block)
    {
        Engine x; x.setSampleRate (48000.0); Controller cx (x);
        cx.setGraph (g); cx.setAutomation (s); cx.play (0);
        return renderAll (x, frames, block);
    };
    const Out ref = renderAt (4096);
    for (int block : { 64, 333 })
    {
        const Out other = block == 64 ? renderAt (64) : renderAt (333);
        double worst = 0.0;
        for (int i = 0; i < frames; ++i) worst = std::max ({ worst, (double) std::fabs (ref.l[(size_t) i] - other.l[(size_t) i]), (double) std::fabs (ref.r[(size_t) i] - other.r[(size_t) i]) });
        std::printf ("  live block %d vs 4096: max |diff| %.3g\n", block, worst);
        CHECK (worst < 1.0e-6, "surround lane output independent of the block size (float rounding only)");
    }
    double w256 = 0.0;
    for (int i = 0; i < frames; ++i) w256 = std::max ({ w256, (double) std::fabs (ref.l[(size_t) i] - live.l[(size_t) i]), (double) std::fabs (ref.r[(size_t) i] - live.r[(size_t) i]) });
    std::printf ("  live block 256 vs 4096: max |diff| %.3g\n", w256);
    CHECK (w256 < 1.0e-6, "block 256 vs 4096: float rounding only");
    { // the parallel join: same output as one thread
        GraphSpec gw = g; gw.tracks.push_back (track ("b", 1.0f, 0.0f, { dc (0, 100000, 0.0f) }));
        auto run = [&] (int workers)
        {
            Engine x; x.setSampleRate (48000.0);
            if (workers > 0) CHECK (x.setWorkerHost (std::make_unique<GraphWorkers> (x, workers, false)), "pool installed");
            Controller cx (x);
            cx.setGraph (gw); cx.setAutomation (s); cx.play (0);
            return renderAll (x, frames, 256);
        };
        CHECK (same (run (0), run (2)), "surround lanes: workers bit-identical with one thread");
    }
    OfflineSpec o; o.sampleRate = 48000; o.start = 0; o.length = frames; o.bitDepth = 32;
    OfflineRender off; ClipStore store;
    CHECK (off.begin (g, &store, o).empty() && off.setAutomation (s).empty(), "offline render with a surround lane starts");
    std::vector<uint8_t> bytes;
    while (! off.done()) CHECK (off.pull (frames, bytes) > 0, "offline pull");
    bool exact = bytes.size() == (size_t) frames * 8;
    for (int i = 0; exact && i < frames; ++i)
    {
        float l, r;
        std::memcpy (&l, bytes.data() + (size_t) i * 8, 4);
        std::memcpy (&r, bytes.data() + (size_t) i * 8 + 4, 4);
        if (l != ref.l[(size_t) i] || r != ref.r[(size_t) i]) exact = false;
    }
    CHECK (exact, "offline surround lane equals live (same segments), sample for sample");
    off.end();

    AutomationSpec bad = s; bad.gen = 2; bad.lanes[0].v[1] = 1.5;
    CHECK (c.setAutomation (bad) == "point value is out of range", "surround lane value above 1 refused");
    AutomationSpec master = s; master.gen = 3; master.lanes[0].track = "@master";
    CHECK (c.setAutomation (master, &applied, &ignored).empty() && applied == 0 && ignored == 1, "master surround lane ignored");
    // a stereo master with the same lane: output bit-identical with no lane
    GraphSpec st = g; st.masterFormat = 0;
    auto runStereo = [&] (bool lane)
    {
        Engine x; x.setSampleRate (48000.0); Controller cx (x);
        cx.setGraph (st); if (lane) cx.setAutomation (s); cx.play (0);
        return renderAll (x, 8192, 300);
    };
    CHECK (same (runStereo (false), runStereo (true)), "stereo master: a surround lane changes nothing");
}

// ---- MX-1 cp1: per-track post-fader peak and RMS match an offline reference ----
static double dbOf (double v) { return v > 1.0e-9 ? 20.0 * std::log10 (v) : -180.0; }

static void testTrackMeters()
{
    std::printf ("MX-1 cp1: per-track peak/RMS reports match the offline reference within 0.1 dB, any block size\n");
    auto make = [] (bool withA, bool withB) {
        GraphSpec g; g.master = 1.0f;
        if (withB) { TrackSpec b = track ("b", 0.6f, 0.4f, { sine (0, 400000, 1700.0f, 0.3f) }); b.outTo = "g"; b.invert = true; g.tracks.push_back (b); }
        if (withA) g.tracks.push_back (track ("a", 0.7f, -0.5f, { sine (0, 400000, 440.0f, 0.5f) }));
        TrackSpec bus = track ("g", 1.0f, 0.0f, {}); g.tracks.push_back (bus);
        return g;
    };
    const int frames = 48000;
    // Reference: each track rendered alone, the level measured from the engine's output itself.
    struct Ref { double pl, pr, rl, rr; };
    auto reference = [&] (bool a, bool b) {
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (make (a, b)).empty(), "reference graph");
        c.play (0);
        const Out o = renderAll (e, frames, 512);
        Ref r { 0, 0, 0, 0 };
        for (int i = 0; i < frames; ++i)
        {
            r.pl = std::max (r.pl, (double) std::fabs (o.l[(size_t) i])); r.pr = std::max (r.pr, (double) std::fabs (o.r[(size_t) i]));
            r.rl += (double) o.l[(size_t) i] * o.l[(size_t) i]; r.rr += (double) o.r[(size_t) i] * o.r[(size_t) i];
        }
        r.rl = std::sqrt (r.rl / frames); r.rr = std::sqrt (r.rr / frames);
        return r;
    };
    const Ref refA = reference (true, false), refB = reference (false, true);
    for (int block : { 64, 480, 1024 })
    {
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (make (true, true)).empty(), "mixed graph");
        CHECK (c.takeMeters().size() == 3, "one reading per track");
        c.play (0);
        std::map<std::string, MeterReading> got;
        double sumL[3] = { 0, 0, 0 }; uint64_t fr[3] = { 0, 0, 0 };
        const char* ids[3] = { "a", "b", "g" };
        renderAll (e, frames, block, [&] (int f) {
            if (f > 0 && (f / block) % 7 == 0) // drain at an irregular rate, as the 100 ms report does
                for (auto& [id, r] : c.takeMeters())
                {
                    auto& m = got[id];
                    m.peakL = std::max (m.peakL, r.peakL); m.peakR = std::max (m.peakR, r.peakR);
                    for (int k = 0; k < 3; ++k) if (id == ids[k]) { sumL[k] += r.rmsL * r.rmsL * (double) r.frames; fr[k] += r.frames; }
                }
        });
        for (auto& [id, r] : c.takeMeters())
        {
            auto& m = got[id];
            m.peakL = std::max (m.peakL, r.peakL); m.peakR = std::max (m.peakR, r.peakR);
            for (int k = 0; k < 3; ++k) if (id == ids[k]) { sumL[k] += r.rmsL * r.rmsL * (double) r.frames; fr[k] += r.frames; }
        }
        const double rmsA = std::sqrt (sumL[0] / (double) fr[0]), rmsB = std::sqrt (sumL[1] / (double) fr[1]), rmsG = std::sqrt (sumL[2] / (double) fr[2]);
        std::printf ("  block %4d: a peakL %.2f dB (ref %.2f) rmsL %.2f dB (ref %.2f); b peakR %.2f dB (ref %.2f); bus rmsL %.2f dB (ref %.2f)\n",
                     block, dbOf (got["a"].peakL), dbOf (refA.pl), dbOf (rmsA), dbOf (refA.rl), dbOf (got["b"].peakR), dbOf (refB.pr), dbOf (rmsG), dbOf (refB.rl));
        CHECK (fr[0] == (uint64_t) frames && fr[1] == (uint64_t) frames, "every played frame is reported exactly once");
        CHECK (std::fabs (dbOf (got["a"].peakL) - dbOf (refA.pl)) < 0.1 && std::fabs (dbOf (got["a"].peakR) - dbOf (refA.pr)) < 0.1, "plain track peak within 0.1 dB");
        CHECK (std::fabs (dbOf (rmsA) - dbOf (refA.rl)) < 0.1, "plain track RMS within 0.1 dB");
        CHECK (std::fabs (dbOf (got["b"].peakR) - dbOf (refB.pr)) < 0.1 && std::fabs (dbOf (got["b"].peakL) - dbOf (refB.pl)) < 0.1, "routed track peak within 0.1 dB");
        CHECK (std::fabs (dbOf (rmsB) - dbOf (refB.rl)) < 0.1, "routed track RMS within 0.1 dB");
        CHECK (std::fabs (dbOf (rmsG) - dbOf (refB.rl)) < 0.1 && std::fabs (dbOf (got["g"].peakL) - dbOf (refB.pl)) < 0.1, "group bus meters what it carries");
        CHECK (e.slot (0).meterDrops.load() + e.slot (1).meterDrops.load() + e.slot (2).meterDrops.load() == 0, "no record dropped");
    }
    {
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (make (true, false)).empty(), "idle graph");
        renderAll (e, 4800, 256); // transport stopped
        for (auto& [id, r] : c.takeMeters()) CHECK (r.frames == 0 && r.peakL == 0.0f, "stopped transport reports no audio");
    }
}

// ---- Pre-fader strip meter: the level the fader multiplies, live while muted or at -inf ----
static void testPreFaderMeters()
{
    std::printf ("pre-fader meters: pre = post / gain on the plain, routed and insert paths; live when muted or at -inf; no allocation\n");
    auto compressor = [] {
        InsertSpec s; s.type = (uint8_t) mmdsp::FxType::Compressor; s.mix = 1.0f;
        mmdsp::defaultParams (mmdsp::FxType::Compressor, s.p.data()); s.p[0] = -30.0f; s.p[1] = 4.0f;
        return s;
    };
    const float gain = 0.25f; // -12.04 dB
    const double gainDb = dbOf (gain);
    for (int block : { 64, 480, 1024 })
    {
        GraphSpec g; g.master = 1.0f;
        g.tracks.push_back (track ("a", gain, 0.0f, { sine (0, 200000, 440.0f, 0.5f) }));                // plain path
        TrackSpec b = track ("b", gain, 0.3f, { sine (0, 200000, 660.0f, 0.4f) }); b.outTo = "g";       // routed path
        g.tracks.push_back (b);
        g.tracks.push_back (track ("c", gain, -0.2f, { sine (0, 200000, 550.0f, 0.5f) }));              // insert path
        g.tracks.push_back (track ("m", 1.0f, 0.0f, { sine (0, 200000, 330.0f, 0.5f) }, true));         // muted
        g.tracks.push_back (track ("z", 0.0f, 0.0f, { sine (0, 200000, 220.0f, 0.5f) }));               // fader at -inf
        g.tracks.push_back (track ("g", 1.0f, 0.0f, {}));
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (g).empty(), "pre-fader graph");
        CHECK (c.setInsert ("c", 0, compressor()).empty(), "compressor insert");
        c.play (0);
        renderAll (e, 9600, block); // past the fader/pan glide
        c.takeMeters();
        // Drained every ~100 blocks (as the 100 ms report does) and merged: peaks by max, RMS by frame-weighted mean square.
        std::map<std::string, MeterReading> got;
        std::map<std::string, std::array<double, 4>> ms; // rmsL, rmsR, preRmsL, preRmsR squared * frames
        auto drain = [&] {
            for (auto& [id, r] : c.takeMeters())
            {
                auto& m = got[id];
                auto& q = ms[id];
                m.peakL = std::max (m.peakL, r.peakL); m.peakR = std::max (m.peakR, r.peakR);
                m.prePeakL = std::max (m.prePeakL, r.prePeakL); m.prePeakR = std::max (m.prePeakR, r.prePeakR);
                const double f = (double) r.frames;
                q[0] += r.rmsL * r.rmsL * f; q[1] += r.rmsR * r.rmsR * f; q[2] += r.preRmsL * r.preRmsL * f; q[3] += r.preRmsR * r.preRmsR * f;
                m.frames += r.frames;
            }
        };
        const long before = gAllocs.load();
        renderAll (e, 48000, block, [&] (int f) { if (f > 0 && (f / block) % 100 == 0) drain(); });
        CHECK (gAllocs.load() == before, "pre-fader metering allocates nothing on the audio thread");
        drain();
        for (auto& [id, m] : got)
            if (m.frames > 0)
            {
                const auto& q = ms[id];
                const double f = (double) m.frames;
                m.rmsL = std::sqrt (q[0] / f); m.rmsR = std::sqrt (q[1] / f); m.preRmsL = std::sqrt (q[2] / f); m.preRmsR = std::sqrt (q[3] / f);
            }
        for (const char* id : { "a", "b", "c" })
        {
            const auto& r = got[id];
            const double dPeak = dbOf (r.peakL) - dbOf (r.prePeakL), dRms = dbOf (r.rmsR) - dbOf (r.preRmsR);
            std::printf ("  block %4d %s: post-pre peakL %.3f dB, rmsR %.3f dB (fader %.3f dB)\n", block, id, dPeak, dRms, gainDb);
            CHECK (r.prePeakL > 0.0f && r.preRmsR > 0.0, "pre-fader level present");
            CHECK (std::fabs (dPeak - gainDb) < 0.05 && std::fabs (dRms - gainDb) < 0.05, "pre = post / gain for a static fader");
        }
        for (const char* id : { "m", "z" })
        {
            const auto& r = got[id];
            CHECK (r.frames == 48000, "silent fader still reports its frames");
            CHECK (r.peakL == 0.0f && r.rmsL == 0.0, "post-fader is silent when muted or at -inf");
            CHECK (r.prePeakL > 0.2f && r.prePeakL <= 0.5f && r.preRmsL > 0.1, "pre-fader stays live when muted or at -inf (0.5 sine, any pan law)");
        }
    }
}

// ---- MX-1b2 cp1: input trim sits before the inserts ----
static void testInputTrim()
{
    std::printf ("MX-1b2 cp1: input trim is applied before the insert chain (within 0.1 dB), 0 dB is bit-exact\n");
    using mmdsp::FxType;
    const float amp = 0.05f, trimGain = 3.98107f; // +12 dB
    auto compressor = [] {
        InsertSpec s; s.type = (uint8_t) FxType::Compressor; s.mix = 1.0f;
        mmdsp::defaultParams (FxType::Compressor, s.p.data()); s.p[0] = -30.0f; s.p[1] = 4.0f; // threshold -30 dB, ratio 4: clearly non-linear here
        return s;
    };
    auto render = [&] (float srcAmp, float trim, int block, bool liveTrim) {
        GraphSpec g; g.master = 1.0f;
        TrackSpec t = track ("a", 1.0f, -0.3f, { sine (0, 96000, 440.0f, srcAmp) });
        if (! liveTrim) t.trim = trim;
        g.tracks.push_back (t);
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (g).empty(), "trim graph");
        CHECK (c.setInsert ("a", 0, compressor()).empty(), "compressor insert");
        if (liveTrim) { ParamUpdate u; u.trim = trim; CHECK (c.setTrack ("a", u).empty(), "live trim accepted"); }
        e.slot (0).snap.store (true);
        c.play (0);
        return renderAll (e, 48000, block);
    };
    auto peak = [] (const Out& o) { double p = 0; for (size_t i = 24000; i < o.l.size(); ++i) p = std::max (p, (double) std::fabs (o.l[i])); return p; };
    for (int block : { 64, 480, 1024 })
    {
        const Out trimmed = render (amp, trimGain, block, false);      // quiet source, +12 dB trim, then the compressor
        const Out prescaled = render (amp * trimGain, 1.0f, block, false); // loud source, no trim, then the same compressor
        const Out postOnly = render (amp, 1.0f, block, false);          // no trim at all
        const double a = dbOf (peak (trimmed)), b = dbOf (peak (prescaled)), c0 = dbOf (peak (postOnly));
        std::printf ("  block %4d: trim-then-insert %.2f dB, pre-scaled source %.2f dB, untrimmed %.2f dB\n", block, a, b, c0);
        CHECK (std::fabs (a - b) < 0.1, "trim acts before the inserts: same as scaling the source");
        CHECK (std::fabs ((a - c0) - 12.0) > 0.5, "the compressor really is non-linear here (a post-insert gain would add exactly 12 dB)");
        const Out live = render (amp, trimGain, block, true);
        CHECK (std::fabs (dbOf (peak (live)) - a) < 0.1, "a live trim update reaches the same level");
    }
    {
        const Out base = render (amp, 1.0f, 480, false);
        const Out live = render (amp, 1.0f, 480, true);
        CHECK (same (base, live), "trim 0 dB is bit-exact with no trim");
    }
    {
        GraphSpec g; TrackSpec t = track ("a", 1.0f, 0.0f, {}); t.trim = 16.5f; g.tracks.push_back (t);
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (g).size() > 0, "trim above +24 dB refused");
    }
}

// ---- DAW-MC2: multicore graph ------------------------------------------------------------------------------------------
// 58 sources + 4 group buses + 2 aux returns (64 tracks, the engine maximum): pre/post sends, polarity, folder gains, inserts
// on sources and buses, a master insert. `v` changes a few levels so a swap to the next variant is audible.
using McInstruments = std::vector<std::shared_ptr<MonoSource>>; // DAW-MC2b: per source track, nullptr = none

static GraphSpec mcGraph (int v, const McInstruments* inst = nullptr)
{
    GraphSpec g;
    g.master = 0.8f;
    for (int t = 0; t < 58; ++t)
    {
        char id[8]; std::snprintf (id, sizeof id, "s%d", t);
        std::vector<Clip> clips { sine ((t * 37) % 900, 200000, 90.0f + 23.0f * (float) t, 0.05f) };
        if (t % 5 == 0) clips.push_back (dc (1000 + t * 11, 3000, 0.01f));
        if (t % 7 == 3) clips.push_back (click (2000 + t * 101, 0.3f));
        TrackSpec ts = track (id, 0.5f + 0.01f * (float) ((t + v) % 9), ((t % 11) - 5) / 6.0f, std::move (clips), t == 13);
        if (inst != nullptr && (*inst)[(size_t) t] != nullptr) ts.instrument = (*inst)[(size_t) t];
        if (t % 4 != 3) ts.outTo = t % 3 == 0 ? "busA" : (t % 3 == 1 ? "busB" : "busC"); // every 4th source stays on the master
        if (t % 6 == 1) ts.sends.push_back ({ "aux1", 0.3f, false });
        if (t % 6 == 2) ts.sends.push_back ({ "aux2", 0.25f + 0.05f * (float) v, true });
        if (t % 9 == 4) { ts.sends.push_back ({ "aux1", 0.1f, true }); ts.sends.push_back ({ "aux2", 0.2f, false }); }
        if (t % 8 == 5) ts.invert = true;
        if (t % 10 == 7) ts.folderGain = 0.6f;
        g.tracks.push_back (std::move (ts));
    }
    auto bus = [] (const char* id, float gain) { return track (id, gain, 0.0f, {}); };
    auto a = bus ("busA", 0.7f); a.outTo = "busD"; a.sends.push_back ({ "aux1", 0.2f, true });
    auto b = bus ("busB", 0.6f); b.outTo = "busD";
    auto c = bus ("busC", 0.65f + 0.05f * (float) v);
    auto d = bus ("busD", 0.9f); d.sends.push_back ({ "aux2", 0.15f, false });
    g.tracks.push_back (a); g.tracks.push_back (b); g.tracks.push_back (c); g.tracks.push_back (d);
    g.tracks.push_back (bus ("aux1", 0.5f)); g.tracks.push_back (bus ("aux2", 0.4f));
    return g;
}

static void mcInserts (Controller& c)
{
    using mmdsp::FxType;
    auto fx = [] (FxType t) { InsertSpec s; s.type = (uint8_t) t; s.mix = 1.0f; mmdsp::defaultParams (t, s.p.data()); return s; };
    for (int t = 0; t < 58; t += 3)
    {
        char id[8]; std::snprintf (id, sizeof id, "s%d", t);
        c.setInsert (id, 0, fx (t % 2 == 0 ? FxType::Eq : FxType::Compressor));
    }
    c.setInsert ("busA", 0, fx (FxType::Compressor));
    c.setInsert ("aux1", 0, fx (FxType::Reverb));
    c.setInsert ("aux2", 0, fx (FxType::ConvReverb)); // FEATURE-convolution-reverb: bit-exact at every worker count too
    c.setInsert ("busD", 0, fx (FxType::Eq));
    c.setInsert ("@master", 0, fx (FxType::Compressor));
}

// Renders the heavy fixture: a timed swap with crossfade, a fader move and a mute toggle while playing, odd block sizes.
static Out mcRender (Engine& e, int frames)
{
    Controller c (e);
    CHECK (c.setGraph (mcGraph (0)).empty(), "mc fixture accepted");
    mcInserts (c);
    c.play (0);
    Out o;
    o.l.resize ((size_t) frames);
    o.r.resize ((size_t) frames);
    int f = 0, k = 0;
    while (f < frames)
    {
        if (k == 20) c.setGraph (mcGraph (1), (int64_t) f + 700); // sample-accurate swap inside a later block
        if (k == 40) { ParamUpdate u; u.gain = 1.2f; c.setTrack ("s7", u); }
        if (k == 55) { ParamUpdate u; u.mute = true; c.setTrack ("busB", u); }
        const int n = std::min (k % 3 == 0 ? 256 : (k % 3 == 1 ? 333 : 1024), frames - f);
        { RtGuard guard; e.render (o.l.data() + f, o.r.data() + f, n); }
        f += n;
        ++k;
    }
    return o;
}

// DAW-MC2b: the same fixture with stateful instrument sources on 12 source tracks. The timed swap keeps 11 of them (the same
// objects in the outgoing and current graph during the crossfade: must still render once per block) and replaces one. A
// stateful source rendered twice, or not at all, in a block changes the output.
static Out mcRenderInstruments (Engine& e, int frames)
{
    McInstruments a (58), b;
    for (int t = 2; t < 58; t += 5) a[(size_t) t] = std::make_shared<StandInVoices> (e.monoSourceOwner(), 48000.0, t);
    b = a;
    b[7] = std::make_shared<StandInVoices> (e.monoSourceOwner(), 48000.0, 99);
    Controller c (e);
    CHECK (c.setGraph (mcGraph (0, &a)).empty(), "mc instrument fixture accepted");
    mcInserts (c);
    c.play (0);
    Out o;
    o.l.resize ((size_t) frames);
    o.r.resize ((size_t) frames);
    int f = 0, k = 0;
    while (f < frames)
    {
        if (k == 20) c.setGraph (mcGraph (1, &b), (int64_t) f + 700);
        if (k == 40) { ParamUpdate u; u.gain = 1.2f; c.setTrack ("s7", u); }
        const int n = std::min (k % 3 == 0 ? 256 : (k % 3 == 1 ? 333 : 1024), frames - f);
        { RtGuard guard; e.render (o.l.data() + f, o.r.data() + f, n); }
        f += n;
        ++k;
    }
    return o;
}

static void testMulticoreInstruments()
{
    std::printf ("multicore: instrument sources render inside their nodes; bit-identical at 0, 1, 3 and 7 workers incl. a crossfade\n");
    const int frames = 48000;
    Engine e0 (true); e0.setSampleRate (48000.0);
    const Out ref = mcRenderInstruments (e0, frames);
    // A fresh engine: e0 still points at the graph its (destroyed) Controller freed, so a second Controller on e0 would
    // crossfade out of freed memory (use-after-free, crashed intermittently once DAW-E6 changed the heap pattern).
    Engine e1 (true); e1.setSampleRate (48000.0);
    const Out plain = mcRender (e1, frames);
    CHECK (! same (ref, plain), "instruments are audible in the fixture");
    CHECK (e0.stats().sourceFailures == 0, "no source failures single-thread");
    for (int w : { 1, 3, 7 })
    {
        Engine e (true); e.setSampleRate (48000.0);
        CHECK (e.setWorkerHost (std::make_unique<GraphWorkers> (e, w, false)), "pool installed");
        const long before = gAllocs.load();
        gWorkerGuard.store (true);
        const Out o = mcRenderInstruments (e, frames);
        gWorkerGuard.store (false);
        char msg[112];
        std::snprintf (msg, sizeof msg, "%d workers: instrument fixture bit-identical to the single-thread render", w);
        CHECK (same (o, ref), msg);
        std::snprintf (msg, sizeof msg, "%d workers: no allocation with instruments in nodes", w);
        CHECK (gAllocs.load() == before, msg);
        CHECK (e.stats().sourceFailures == 0, "no source failures with workers");
        const McStats s = e.mcStats();
        CHECK (s.nodesWorkers > 0, "workers rendered nodes (and so instruments)");
    }
}

static void testMulticoreParity()
{
    std::printf ("multicore: 64-track bus/send/insert fixture is bit-identical at 0, 1, 2, 3 and 7 workers; no allocation on any thread\n");
    const int frames = 48000;
    Engine e0; e0.setSampleRate (48000.0);
    CHECK (e0.setWorkerHost (nullptr), "single-thread engine");
    const Out ref = mcRender (e0, frames);
    float peak = 0.0f;
    for (float v : ref.l) peak = std::max (peak, std::fabs (v));
    CHECK (peak > 0.05f && peak < 4.0f, "fixture is audible and finite");
    CHECK (e0.mcStats().runs == 0, "no pool: never runs in parallel");
    for (int w : { 1, 2, 3, 7 })
    {
        Engine e; e.setSampleRate (48000.0);
        CHECK (e.setWorkerHost (std::make_unique<GraphWorkers> (e, w, false)), "pool installed");
        CHECK (e.workerCount() == w, "worker count");
        const long before = gAllocs.load();
        gWorkerGuard.store (true);
        const Out o = mcRender (e, frames);
        gWorkerGuard.store (false);
        char msg[96];
        std::snprintf (msg, sizeof msg, "%d workers: bit-identical to the single-thread render", w);
        CHECK (same (o, ref), msg);
        std::snprintf (msg, sizeof msg, "%d workers: no allocation on the audio thread or a worker", w);
        CHECK (gAllocs.load() == before, msg);
        const McStats s = e.mcStats();
        CHECK (s.runs > 0 && s.nodesAudio + s.nodesWorkers >= s.runs * 2, "parallel runs happened");
        std::printf ("    %d workers: runs %llu, nodes audio %llu / workers %llu, worst join %.1f us\n", w,
                     (unsigned long long) s.runs, (unsigned long long) s.nodesAudio, (unsigned long long) s.nodesWorkers,
                     (double) s.worstJoinNs / 1000.0);
        if (timingStrict()) CHECK (s.worstJoinNs < 5000000, "worst join under 5 ms (MM_RT_TIMING=1, quiet PC)");
    }
    { // offline render with a pool equals the real-time single-thread engine on the same routed fixture
        Engine::poolFactory.store ([] (Engine& en) -> std::unique_ptr<WorkerHost> { return std::make_unique<GraphWorkers> (en, 3, false); });
        GraphSpec g = mcGraph (0);
        OfflineSpec os; os.sampleRate = 48000; os.start = 0; os.length = 9600; os.bitDepth = 32;
        OfflineRender off;
        ClipStore store;
        CHECK (off.begin (g, &store, os).empty(), "offline render with a pool starts");
        std::vector<uint8_t> bytes;
        while (! off.done()) if (off.pull (9600, bytes) <= 0) break;
        off.end();
        Engine::poolFactory.store (nullptr);
        Engine es; es.setSampleRate (48000.0);
        Controller cs (es);
        cs.setGraph (g);
        cs.play (0);
        const Out rt = renderAll (es, 9600, 256);
        bool exact = bytes.size() == (size_t) 9600 * 8;
        for (int i = 0; exact && i < 9600; ++i)
        {
            float l, r;
            std::memcpy (&l, bytes.data() + (size_t) i * 8, 4);
            std::memcpy (&r, bytes.data() + (size_t) i * 8 + 4, 4);
            if (l != rt.l[(size_t) i] || r != rt.r[(size_t) i]) exact = false;
        }
        CHECK (exact, "offline render with 3 workers equals the single-thread real-time engine");
    }
}

// A host whose wake() does nothing: two "chaos" threads call mcWork at random moments instead, so workers arrive late, early,
// during swaps and after graphs were freed. Output must still equal the single-thread render, and nothing may crash.
struct ChaosHost final : WorkerHost
{
    int count() const noexcept override { return 2; }
    void wake() noexcept override {}
};

static void testMulticoreLateWorkers()
{
    std::printf ("multicore: workers that wake late or at random never change the output\n");
    const int frames = 24000;
    Engine e0; e0.setSampleRate (48000.0);
    const Out ref = mcRender (e0, frames);
    Engine e; e.setSampleRate (48000.0);
    CHECK (e.setWorkerHost (std::make_unique<ChaosHost>()), "chaos host installed");
    std::atomic<bool> stop { false };
    auto chaos = [&] (int p) {
        uint32_t x = 0x9e3779b9u * (uint32_t) p;
        while (! stop.load())
        {
            e.mcWork (p);
            x ^= x << 13; x ^= x >> 17; x ^= x << 5;
            if ((x & 7u) == 0) std::this_thread::yield();
        }
    };
    std::thread t1 (chaos, 1), t2 (chaos, 2);
    const Out o = mcRender (e, frames);
    stop.store (true);
    t1.join();
    t2.join();
    CHECK (same (o, ref), "random/late workers: bit-identical to the single-thread render");
    const McStats s = e.mcStats();
    CHECK (s.nodesWorkers > 0, "the random workers did render nodes");
    std::printf ("    runs %llu, nodes audio %llu / workers %llu\n", (unsigned long long) s.runs, (unsigned long long) s.nodesAudio,
                 (unsigned long long) s.nodesWorkers);
    // A pool cannot be swapped while driven.
    e.setDriven (true);
    CHECK (! e.setWorkerHost (nullptr), "pool change refused while driven");
    e.setDriven (false);
    CHECK (e.setWorkerHost (nullptr) && e.workerCount() == 0, "pool removed while not driven");
}

// DAW-E6c: per-node timing for the performance panel. Off = nothing counted; on = every rendered node and the master chain
// counted, participants' node time adds up, output unchanged, no allocation; overhead measured on the 64-track fixture.
static void testPerfTiming()
{
    std::printf ("perf timing: off counts nothing, on times every node and the master, same output, overhead measured\n");
    for (int w : { 0, 3 })
    {
        const int frames = 48000;
        Engine e0; e0.setSampleRate (48000.0);
        if (w > 0) CHECK (e0.setWorkerHost (std::make_unique<GraphWorkers> (e0, w, false)), "pool installed");
        const Out ref = mcRender (e0, frames);
        const Engine::PerfRead off = e0.perfRead();
        uint64_t offSum = 0;
        for (auto v : off.nodeNs) offSum += v;
        for (auto v : off.partNs) offSum += v;
        CHECK (offSum == 0, "timing off: no node or participant time recorded");
        CHECK (off.budgetNs > 0, "budget still counted while off");

        Engine e; e.setSampleRate (48000.0);
        if (w > 0) CHECK (e.setWorkerHost (std::make_unique<GraphWorkers> (e, w, false)), "pool installed");
        e.setPerfTiming (true);
        const long before = gAllocs.load();
        gWorkerGuard.store (true);
        const Out o = mcRender (e, frames);
        gWorkerGuard.store (false);
        CHECK (gAllocs.load() == before, "timing on: no allocation on the audio thread or a worker");
        CHECK (same (o, ref), "timing on: output bit-identical to timing off");
        const Engine::PerfRead on = e.perfRead();
        int timed = 0;
        uint64_t trackNs = 0, partSum = 0;
        for (int s = 0; s < kMaxTracks; ++s) if (on.nodeNs[(size_t) s] > 0) { ++timed; trackNs += on.nodeNs[(size_t) s]; }
        for (auto v : on.partNs) partSum += v;
        CHECK (timed >= 60, "every fixture node was timed");
        CHECK (on.nodeNs[(size_t) kMaxTracks] > 0, "the master chain was timed");
        CHECK (partSum == trackNs, "participants' node time equals the tracks' node time");
        CHECK (on.nodePeak[(size_t) kMaxTracks] > 0.0f, "master peak recorded");
        if (w == 0) CHECK (trackNs <= on.busyNs, "single thread: node time fits inside the callback busy time");
        if (w > 0) CHECK (on.workers == w, "worker count reported");
        const Engine::PerfRead again = e.perfRead();
        CHECK (again.nodeNs[0] == 0 && again.nodePeak[(size_t) kMaxTracks] == 0.0f, "a read returns deltas and resets peaks");

        // Overhead is a BENCHMARK, not a correctness check (the correctness parts are above: identical output, every node
        // timed, no allocation). 5 trials; each trial = min busy time over 5 renders per mode, off and on INTERLEAVED so a
        // load burst from other processes hits both modes alike (the min drops the disturbed runs). The verdict uses the
        // MEDIAN trial; "consistently over" = every trial over the bound. Even that only FAILS with MM_RT_PERF_STRICT=1
        // (quiet-PC benchmark runs); otherwise it prints a WARN line with the numbers, because a busy PC (two lanes
        // building) pushed even the min-of-9 to 31.5 % with identical output (dev-16, 2026-11-13).
        constexpr int kTrials = 5, kRuns = 5;
        double pcts[kTrials] {};
        int over = 0;
        // Single thread is deterministic: 15 %. With workers the pool's wake-up jitter adds a few ms even on the min: 25 %.
        // A real per-node cost regression (extra clock reads per node = tens of %) is over both in every trial.
        const double bound = w == 0 ? 15.0 : 25.0;
        for (int t = 0; t < kTrials; ++t)
        {
            uint64_t tOff = UINT64_MAX, tOn = UINT64_MAX;
            for (int i = 0; i < kRuns; ++i)
                for (bool timing : { false, true })
                {
                    Engine x; x.setSampleRate (48000.0);
                    if (w > 0) x.setWorkerHost (std::make_unique<GraphWorkers> (x, w, false));
                    x.setPerfTiming (timing);
                    (void) x.perfRead();
                    mcRender (x, frames);
                    uint64_t& slot = timing ? tOn : tOff;
                    slot = std::min (slot, x.perfRead().busyNs);
                }
            pcts[t] = tOff > 0 ? ((double) tOn - (double) tOff) * 100.0 / (double) tOff : 0.0;
            if (pcts[t] >= bound) ++over;
            std::printf ("    %d workers, trial %d: min busy off %.2f ms, on %.2f ms, overhead %+.2f %%\n", w, t + 1,
                         (double) tOff / 1.0e6, (double) tOn / 1.0e6, pcts[t]);
        }
        double sorted[kTrials];
        for (int t = 0; t < kTrials; ++t) sorted[t] = pcts[t];
        for (int a = 1; a < kTrials; ++a)
            for (int b = a; b > 0 && sorted[b - 1] > sorted[b]; --b) std::swap (sorted[b - 1], sorted[b]);
        const double median = sorted[kTrials / 2];
        const char* strictEnv = std::getenv ("MM_RT_PERF_STRICT");
        const bool strict = timingStrict() || (strictEnv != nullptr && strictEnv[0] == '1');
        const bool consistentlyOver = over == kTrials;
        std::printf ("    %d workers: median overhead %+.2f %% over %d trials (bound %.0f %%, %d/%d trials over; 64 tracks + master, "
                     "1 s of audio)%s\n", w, median, kTrials, bound, over, kTrials, strict ? " [MM_RT_PERF_STRICT]" : "");
        if (strict)
            CHECK (! consistentlyOver,
                   "timing overhead under the noise bound in at least one trial (15 % single thread, 25 % with workers; expected ~1-5 %)");
        else if (median >= bound || consistentlyOver)
            std::printf ("  WARN: perf timing overhead %+.2f %% (median) >= %.0f %% bound with %d workers, %d/%d trials over; "
                         "benchmark only, not failed (set MM_RT_PERF_STRICT=1 on a quiet PC to make it fail)\n",
                         median, bound, w, over, kTrials);
    }
}

static Engine::PoolFactory gSuiteFactory (int w)
{
    static int workers = 0;
    workers = w;
    if (w <= 0) return nullptr;
    return [] (Engine& en) -> std::unique_ptr<WorkerHost> { return std::make_unique<GraphWorkers> (en, workers, false); };
}

// ---- R12b-hardware-inserts: hardware insert (type 17). The device is simulated: a cable takes the send outputs 3-4 back to
// inputs 1-2 after D frames, the round trip the ping would measure. The insert reports D to PDC, so the track through the
// hardware lines up with a dry track exactly; without a device it is a pure D-frame delay; bypassed it keeps the latency.
// AU-creative-fx: an amp reports its oversampling latency to PDC (also bypassed), a cabinet none; both render without allocation.
static void testAmpCabinetChain()
{
    std::printf ("AU-creative-fx: amp + cabinet in a chain (PDC, bypass keeps latency)\n");
    using mmdsp::FxType;
    for (FxType t : { FxType::Amp, FxType::Cabinet })
        for (bool bypass : { false, true })
        {
            InsertSpec s; s.type = (uint8_t) t; s.mix = 1.0f; s.bypass = bypass;
            mmdsp::defaultParams (t, s.p.data());
            GraphSpec g; g.master = 1.0f; g.chains = true;
            auto ta = track ("a", 1.0f, 0.0f, { click (1000, 0.5f) });
            ta.inserts = { s };
            g.tracks = { ta };
            Engine e; e.setSampleRate (48000.0); Controller c (e);
            CHECK (c.setGraph (g).empty(), "amp/cabinet graph accepted");
            const int want = mmdsp::latencyFor (t, s.p.data(), 48000.0);
            CHECK (c.pdcTotal() == want, "PDC reports the amp/cabinet latency (bypassed too)");
            CHECK ((t == FxType::Amp) == (want > 0), "amp has latency, cabinet none");
            c.play (0);
            const Out o = renderAll (e, 4096, 128);
            bool fin = true;
            for (float v : o.l) fin = fin && std::isfinite (v);
            CHECK (fin, "amp/cabinet render finite");
        }
}

static void testHardwareInsert()
{
    std::printf ("R12b-hardware-inserts: hardware insert (cable send 3-4 -> return 1-2, round trip -> PDC, no allocation)\n");
    using mmdsp::FxType;
    constexpr int D = 300, frames = 4096, block = 128;
    auto hw = [] (int lat, bool mono = false, bool bypass = false) {
        InsertSpec s; s.type = (uint8_t) FxType::Hardware; s.mix = 1.0f; s.bypass = bypass;
        mmdsp::defaultParams (FxType::Hardware, s.p.data());
        s.p[2] = (float) lat; s.p[5] = mono ? 1.0f : 0.0f;
        return s;
    };
    {
        float p[mmdsp::kParams]; mmdsp::defaultParams (FxType::Hardware, p);
        CHECK (p[0] == 3.0f && p[1] == 1.0f && mmdsp::latencyFor (FxType::Hardware, 48000.0) == 0, "defaults: send 3-4, return 1-2, not measured");
        p[2] = 1.0e9f; CHECK (mmdsp::hwLatency (p) == mmdsp::kMaxHwLat, "round trip clamped to kMaxHwLat");
        p[2] = std::nanf (""); CHECK (mmdsp::hwLatency (p) == 0, "NaN round trip = 0");
        CHECK (mmdsp::hwChannel (std::nanf ("")) == 0 && mmdsp::hwChannel (1.0e9f) == mmdsp::kHwCh - 1, "channels clamped");
    }
    auto graph = [] (const InsertSpec* a, const InsertSpec* b) {
        GraphSpec g; g.master = 1.0f; g.chains = true;
        auto ta = track ("a", 1.0f, 0.0f, { click (1000, 0.5f) });
        auto tb = track ("b", 1.0f, 0.0f, { click (1000, 0.25f) });
        if (a != nullptr) ta.inserts = { *a };
        if (b != nullptr) tb.inserts = { *b };
        g.tracks = { ta, tb };
        return g;
    };
    // device == false: nobody fills the engine's HwIo (offline). true: the simulated device and cable, one chunk per block.
    struct Run { Out o; float cablePeak = 0; int sendBlocks = 0; };
    auto run = [&] (const InsertSpec* a, const InsertSpec* b, bool device) {
        Run r;
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (graph (a, b)).empty(), "hardware graph");
        if (a != nullptr) CHECK (c.pdcTotal() == mmdsp::hwLatency (a->p.data()), "PDC reports the measured round trip");
        c.play (0);
        if (! device) { r.o = renderAll (e, frames, block); return r; }
        auto& io = e.hardwareIo();
        std::vector<float> cableL ((size_t) frames, 0.0f), cableR ((size_t) frames, 0.0f), stage ((size_t) mmdsp::kHwCh * kMaxBlock, 0.0f);
        std::vector<float> inL ((size_t) kMaxBlock), inR ((size_t) kMaxBlock);
        r.o.l.resize ((size_t) frames); r.o.r.resize ((size_t) frames);
        uint64_t id = 0;
        for (int f = 0; f < frames; f += block)
        {
            const int n = std::min (block, frames - f);
            for (int i = 0; i < n; ++i)
            {
                const int src = f + i - D;
                inL[(size_t) i] = src >= 0 ? cableL[(size_t) src] : 0.0f;
                inR[(size_t) i] = src >= 0 ? cableR[(size_t) src] : 0.0f;
            }
            io.frames = n;
            for (int ch = 0; ch < mmdsp::kHwCh; ++ch) { io.in[ch] = nullptr; io.out[ch] = stage.data() + (size_t) ch * kMaxBlock; }
            io.in[0] = inL.data(); io.in[1] = inR.data();
            io.chunk.store (++id, std::memory_order_release);
            { RtGuard g; e.render (r.o.l.data() + f, r.o.r.data() + f, n); }
            bool sent = false;
            for (int ch : { 2, 3 })
                if (io.claim[ch].load (std::memory_order_acquire) == id)
                {
                    sent = true;
                    auto& cable = ch == 2 ? cableL : cableR;
                    for (int i = 0; i < n; ++i) { cable[(size_t) (f + i)] = stage[(size_t) ch * kMaxBlock + (size_t) i]; r.cablePeak = std::max (r.cablePeak, std::fabs (cable[(size_t) (f + i)])); }
                }
            if (sent) ++r.sendBlocks;
            io.chunk.store (0, std::memory_order_release);
        }
        // mono: the send is on output 3 only and input 1 returns on both sides
        if (a != nullptr && a->p[5] >= 0.5f) for (int i = 0; i < frames; ++i) CHECK (cableR[(size_t) i] == 0.0f, "mono send leaves output 4 alone");
        return r;
    };
    const long allocs0 = gAllocs.load();
    gWorkerGuard.store (true);
    const Run plain = run (nullptr, nullptr, false);
    int at = -1;
    for (int i = 0; i < frames; ++i) if (plain.o.l[(size_t) i] != 0.0f) { at = i; break; }
    CHECK (at == 1000, "premise: the clicks play at frame 1000 without the insert");
    auto delayedBy = [&] (const Out& o, int d) {
        double worst = 0; int where = -1;
        for (int i = 0; i < frames; ++i)
        {
            const float wl = i >= d ? plain.o.l[(size_t) (i - d)] : 0.0f, wr = i >= d ? plain.o.r[(size_t) (i - d)] : 0.0f;
            const double e = std::max (std::fabs ((double) o.l[(size_t) i] - wl), std::fabs ((double) o.r[(size_t) i] - wr));
            if (e > worst) { worst = e; where = i; }
        }
        if (worst > 0) std::printf ("    vs plain + %d: max |diff| %.3g at %d (got %.6f, want %.6f)\n", d, worst, where, where >= 0 ? o.l[(size_t) where] : 0.0f, where >= d ? plain.o.l[(size_t) (where - d)] : 0.0f);
        return worst == 0;
    };
    const auto ins = hw (D), mono = hw (D, true), byp = hw (D, false, true), zero = hw (0);
    const Run offline = run (&ins, nullptr, false);
    CHECK (delayedBy (offline.o, D), "no device: the mix is the plain mix D frames later, bit for bit (dry track aligned by PDC)");
    const Run dev = run (&ins, nullptr, true);
    CHECK (delayedBy (dev.o, D), "device: send 3-4 -> cable -> return 1-2 lines up with the dry track exactly (bit for bit)");
    CHECK (dev.sendBlocks == frames / block && dev.cablePeak > 0.3f, "the send reached outputs 3-4 every chunk");
    const Run devMono = run (&mono, nullptr, true);
    CHECK (delayedBy (devMono.o, D), "mono: (L+R)/2 out, input 1 back on both sides (centred track: identical)");
    const Run bypassed = run (&byp, nullptr, true);
    CHECK (delayedBy (bypassed.o, D), "bypassed: dry, still D frames late (keeps its latency)");
    CHECK (bypassed.sendBlocks == 0, "bypassed: nothing is sent");
    const Run unmeasured = run (&zero, nullptr, true);
    CHECK (! delayedBy (unmeasured.o, 0), "not measured (0): PDC knows nothing, the returned track arrives late (the UI asks for a ping)");
    // Two inserts on the same send pair: one writer per channel and chunk; the other insert's send is dropped, never summed.
    const Run clash = run (&ins, &ins, true);
    const float aPeak = dev.cablePeak;
    CHECK (std::fabs (clash.cablePeak - aPeak) < 1e-6f || std::fabs (clash.cablePeak - 0.5f * aPeak) < 1e-6f, "same send pair twice: one writer, never the sum");
    gWorkerGuard.store (false);
    CHECK (gAllocs.load() == allocs0, "no allocation in render (audio thread and graph workers)");
    // Export (offline render drops the PDC total): with the hardware insert the file equals the plain export bit for bit.
    {
        const auto plainOff = offlineFloats (graph (nullptr, nullptr), frames);
        const auto hwOff = offlineFloats (graph (&ins, nullptr), frames);
        CHECK (plainOff == hwOff, "export: hardware insert (no device) = plain export, on the timeline sample");
    }
}

int main (int argc, char** argv)
{
    gMainThread = std::this_thread::get_id();
    // A trailing `noprio` runs any soak without the real-time thread/memory setup (the pre-fix baseline, for A/B on one machine).
    std::setvbuf (stdout, nullptr, _IONBF, 0); // unbuffered: long soaks show progress, a crash still shows how far the run got
    // Trailing options in any order: `noprio`, `spin<us>`, `pacer=event`, `gaps`, `affinity=last|not0`, `loudness`, `keyed` (soak/soakbuf only).
    bool rtSetup = true;
    while (argc >= 3)
    {
        const std::string last = argv[argc - 1];
        if (last == "noprio") rtSetup = false;
        else if (last.rfind ("spin", 0) == 0 && last.size() > 4) gSpinUs = std::atol (last.c_str() + 4);
        else if (last == "pacer=event") gEventPacer = true;
        else if (last == "gaps") gGaps = true;
        else if (last == "loudness") gLoudness = true;
        else if (last == "keyed") gKeyed = true;
        else if (last == "affinity=last") gAffinity = "last";
        else if (last == "affinity=not0") gAffinity = "not0";
        else if (last.rfind ("workers=", 0) == 0) gSoakWorkers = std::clamp (std::atoi (last.c_str() + 8), 0, kMaxWorkers);
        else break;
        --argc;
    }
    if (argc >= 5 && std::string (argv[1]) == "tracksbuf") { tracksSoak (std::atoi (argv[2]), std::atoi (argv[3]), std::atoi (argv[4]), rtSetup); return 0; }
    if (argc >= 4 && std::string (argv[1]) == "seekloop") { seekLoopSoak (std::atoi (argv[2]), std::atoi (argv[3]), rtSetup); return 0; }
    if (argc >= 4 && std::string (argv[1]) == "soakbuf") { soak (std::atoi (argv[2]), false, std::atoi (argv[3]), rtSetup); return 0; }
    if (argc >= 3 && std::string (argv[1]) == "soak") { soak (std::atoi (argv[2]), argc >= 4 && std::string (argv[3]) == "legacy", 0, rtSetup); return 0; }
#ifdef _WIN32
    timeBeginPeriod (1); // 1 ms sleeps for the paced threads in the stress tests
#endif
    std::setvbuf (stdout, nullptr, _IONBF, 0); // unbuffered: a crash still shows how far the run got
    if (argc >= 2 && std::string (argv[1]) == "hwinsert") // the hardware insert fixture alone, at 0 / 1 / 3 workers
    {
        for (int workers : { 0, 1, 3 }) { std::printf ("==== engine graph workers: %d ====\n", workers); Engine::poolFactory.store (gSuiteFactory (workers)); testHardwareInsert(); }
        Engine::poolFactory.store (nullptr);
        std::printf (gFailed == 0 ? "ALL PASSED\n" : "%d FAILED\n", gFailed);
        return gFailed == 0 ? 0 : 1;
    }
    if (argc >= 2 && std::string (argv[1]) == "reclaimrace") // the graph reclaim race stress alone (single-threaded engine)
    {
        testGraphReclaimRace();
        std::printf (gFailed == 0 ? "ALL PASSED\n" : "%d FAILED\n", gFailed);
        return gFailed == 0 ? 0 : 1;
    }
    {
        // setSampleRate refuses rates filter design cannot handle and keeps the previous one.
        auto e = std::make_unique<Engine>(); // large object: never on the stack
        CHECK (e->setSampleRate (44100.0) && e->sampleRate() == 44100.0, "44.1 kHz accepted");
        CHECK (! e->setSampleRate (10.0) && ! e->setSampleRate (0.0) && ! e->setSampleRate (-48000.0) && ! e->setSampleRate (1.0e7), "out-of-range rates refused");
        CHECK (! e->setSampleRate (std::numeric_limits<double>::quiet_NaN()) && e->sampleRate() == 44100.0, "NaN refused, rate kept");
    }
    testMulticoreParity();
    testMulticoreInstruments();
    testMulticoreLateWorkers();
    testPerfTiming();
    // DAW-MC2: every fixture below runs single-threaded, then with 1 and 3 graph workers in every engine (offline renders too):
    // the bit-exact references must hold at any worker count.
    for (int workers : { 0, 1, 3 })
    {
    std::printf ("==== engine graph workers: %d ====\n", workers);
    Engine::poolFactory.store (gSuiteFactory (workers));
    testBlockIndependence();
    testSampleAccurate();
    testSwapContinuity();
    testQueueStress();
    testGraphReclaimRace();
    testGraphRejected();
    testOverrunCounter();
    testNoAllocation();
    testStallRecorder();
    testStopSupersedesFuturePlay();
    testClockSnap();
    testRouting();
    testRoutingOfflineParity();
    testGraphChainsNull();
    testSidechainKey();
    testFollower();
    testFollowerTargets();
    testSidechainKeyAutomatedAndStem();
    testConvReverbNull();
    testConvUserIrNull();
    testGraphChainsAlignment();
    testMasterLatency();
    testHeavyReuse();
    testGraphChainsUpdates();
    testAutomation();
    testBuiltinAutomation();
    testPluginParamLanes();
    testCompCrossfade();
    testRoutedInsertUpdates();
    testDoubleSumming();
    testDenormals();
    testSmoothing();
    testSwitchesClickFree();
    testBadOutputGuard();
    testNullTests();
    testPanLaws();
    testSurroundMaster();
    testObjects();
    testSurroundLanes();
    testTrackMeters();
    testPreFaderMeters();
    testInputTrim();
    testMetronomeClicks();
    testAmpCabinetChain();
    testHardwareInsert();
    }
    Engine::poolFactory.store (nullptr);
    std::printf (gFailed == 0 ? "ALL PASSED\n" : "%d FAILED\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}
