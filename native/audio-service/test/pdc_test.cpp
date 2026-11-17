// Headless tests for plugin delay compensation (src/Pdc.h + RtEngine PDC, task DAW-E6). No JUCE, no device.
//   mm-pdc-test.exe   runs every test, exit code 0 = all passed
// Real latency comes from the built-in limiter (look-ahead 72 frames at 48 kHz; a bypassed limiter keeps its latency as a
// pure delay), so alignment is checked sample-exactly against a reference where every path carries the same latency.
// Hosted-plugin latency enters through Controller::setPluginLatency (the supervisor's reported value).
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

using namespace mmrt;
static const double kRate = 48000.0;
static const int kLim = 72; // limiter look-ahead at 48 kHz

static TrackSpec impulseTrack (const std::string& id, int64_t at, float amp)
{
    TrackSpec t; t.id = id;
    Clip k; k.start = at; k.length = 1; k.source = Source::Click; k.amp = amp; t.clips.push_back (k);
    return t;
}

static InsertSpec limiter (bool bypass)
{
    InsertSpec s; s.type = (uint8_t) mmdsp::FxType::Limiter; s.bypass = bypass;
    mmdsp::defaultParams (mmdsp::FxType::Limiter, s.p.data());
    return s;
}

static void render (Engine& e, std::vector<float>& l, std::vector<float>& r, int from, int to, int block, bool guard = false)
{
    for (int f = from; f < to; f += block)
    {
        const int n = std::min (block, to - f);
        if (guard) gRtGuard = true;
        e.render (l.data() + f, r.data() + f, n);
        gRtGuard = false;
    }
}

static double maxDiff (const std::vector<float>& a, const std::vector<float>& b)
{
    double m = 0;
    for (size_t i = 0; i < a.size() && i < b.size(); ++i) m = std::max (m, (double) std::fabs (a[i] - b[i]));
    return m;
}

static int firstNonZero (const std::vector<float>& a)
{
    for (size_t i = 0; i < a.size(); ++i) if (a[i] != 0.0f) return (int) i;
    return -1;
}

static void testPlanner()
{
    std::printf ("planner\n");
    using namespace mmpdc;
    { // two parallel tracks, one with 512 samples latency
        std::vector<TrackIn> in (2);
        in[0].latency = 512;
        const Plan p = plan (in);
        CHECK (p.active && p.total == 512, "total 512");
        CHECK (p.tracks[0].outDelay == 0 && p.tracks[1].outDelay == 512, "direct track delayed by 512");
    }
    { // A(100) -> bus(50) -> master, B(0) -> bus, C(0) -> master
        std::vector<TrackIn> in (4);
        in[0].latency = 100; in[0].outTo = 3;
        in[1].outTo = 3;
        in[3].latency = 50;
        const Plan p = plan (in);
        CHECK (p.tracks[3].arrival == 100 && p.tracks[3].out == 150, "bus arrival 100, out 150");
        CHECK (p.tracks[0].outDelay == 0 && p.tracks[1].outDelay == 100, "bus inputs aligned");
        CHECK (p.tracks[2].outDelay == 150 && p.tracks[3].outDelay == 0 && p.total == 150, "master aligned at 150");
    }
    { // ME-3: sends and returns. A(200) post send -> R, pre send from B(0) -> R, R(0) -> master; A and B to master too.
        std::vector<TrackIn> in (3);
        in[0].latency = 200; in[0].sends.push_back ({ 2, true });
        in[1].sends.push_back ({ 2, false });
        const Plan p = plan (in);
        CHECK (p.tracks[0].sendDelay[0] == 0 && p.tracks[1].sendDelay[0] == 200, "send from the direct track delayed into the return");
        CHECK (p.tracks[2].arrival == 200 && p.tracks[2].outDelay == 0, "return arrives at 200");
        CHECK (p.tracks[0].outDelay == 0 && p.tracks[1].outDelay == 200 && p.total == 200, "dry paths aligned with the return");
    }
    { // sidechain key edges: the key lines up with the keyed position's input, never a negative delay
        std::vector<TrackIn> in (3);
        in[0].latency = 0;                                      // voice, no latency
        in[1].latency = 64; in[1].keys.push_back ({ 0, 64 });   // keyed position after 64 samples of look-ahead
        const Plan a = plan (in);
        CHECK (a.tracks[1].keyDelay.size() == 1 && a.tracks[1].keyDelay[0] == 64 && a.tracks[1].arrival == 0, "key delayed by the look-ahead before the keyed position");
        in[0].latency = 200;                                    // the source is now later than the keyed input
        const Plan b = plan (in);
        CHECK (b.tracks[1].arrival == 136 && b.tracks[1].keyDelay[0] == 0 && b.tracks[1].srcDelay == 136, "a late key delays the keyed track (as a late bus input does)");
        CHECK (b.tracks[1].out == 200 && b.total == 200, "keyed track out = source out; graph total unchanged by the key");
        in[1].keys = { { 2, 0 } };                              // a later track is ignored (the caller refuses it)
        const Plan c = plan (in);
        CHECK (c.tracks[1].keyDelay[0] == 0 && c.tracks[1].arrival == 0, "a key from a later track is ignored");
    }
    { // a bus with its own sources: sources delayed to the bus input's arrival
        std::vector<TrackIn> in (2);
        in[0].latency = 300; in[0].outTo = 1;
        const Plan p = plan (in);
        CHECK (p.tracks[1].srcDelay == 300, "own sources of a bus delayed by the arrival");
    }
    { // clamp, no fixed track count
        std::vector<TrackIn> in (64);
        in[0].latency = 150000;
        const Plan p = plan (in);
        CHECK (p.limited && p.tracks[1].outDelay == kMaxPdc, "delay above the limit is clamped and reported");
        std::vector<TrackIn> none (64);
        CHECK (! plan (none).active, "no latency: PDC inactive");
    }
    { // ring: write/read delayed, stale history masked after clear
        DelayRing ring (ringCapacity (100, 64));
        std::vector<float> a (64), b (64), ol (64), orr (64);
        for (int blk = 0; blk < 4; ++blk)
        {
            for (int i = 0; i < 64; ++i) { a[(size_t) i] = (float) (blk * 64 + i + 1); b[(size_t) i] = -a[(size_t) i]; }
            ring.write (a.data(), b.data(), 64);
            ring.read (ol.data(), orr.data(), 64, 100);
            const int s0 = blk * 64 - 100; // input index of the first output sample
            CHECK (ol[0] == (s0 >= 0 ? (float) (s0 + 1) : 0.0f) && orr[63] == -(s0 + 63 >= 0 ? (float) (s0 + 64) : 0.0f), "ring delays by 100, silence before");
        }
        ring.clear();
        ring.write (a.data(), b.data(), 64);
        ring.read (ol.data(), orr.data(), 64, 100);
        CHECK (ol[0] == 0.0f && ol[63] == 0.0f, "cleared ring plays silence, never stale audio");
    }
}

// Two parallel tracks with an impulse each at 1000: A through a limiter, B direct. PDC delays B by the limiter's latency,
// so the master equals the reference where B carries a bypassed limiter (same latency as a pure delay): sample-exact.
static void testParallelAlignment()
{
    std::printf ("parallel tracks aligned at the master\n");
    const int N = 9600;
    auto run = [&] (bool refBypassedOnB, int block) {
        Engine e; e.setSampleRate (kRate);
        Controller c (e);
        GraphSpec g;
        g.tracks.push_back (impulseTrack ("a", 1000, 0.1f));
        g.tracks.push_back (impulseTrack ("b", 1000, 0.05f));
        CHECK (c.setGraph (g).empty(), "setGraph");
        CHECK (c.setInsert ("a", 0, limiter (false)).empty(), "limiter on a");
        if (refBypassedOnB) CHECK (c.setInsert ("b", 0, limiter (true)).empty(), "bypassed limiter on b");
        CHECK (c.pdcTotal() == kLim, "graph latency = limiter look-ahead");
        CHECK (c.play (0).empty(), "play");
        std::vector<float> l ((size_t) N), r ((size_t) N);
        gAllocs.store (0);
        render (e, l, r, 0, N, block, true);
        CHECK (gAllocs.load() == 0, "no allocation in render with PDC active");
        return std::make_pair (l, r);
    };
    for (int block : { 64, 480, 4096 })
    {
        const auto ref = run (true, block);
        const auto got = run (false, block);
        CHECK (firstNonZero (got.first) == 1000 + kLim, "nothing before the compensated position");
        CHECK (maxDiff (ref.first, got.first) == 0.0 && maxDiff (ref.second, got.second) == 0.0, "sample-exact match with the equal-latency reference");
    }
}

// ME-3: a post send from the latent track into an aux return, and a direct track. All three paths meet at 1000 + latency.
static void testSendsAndReturns()
{
    std::printf ("sends and returns aligned\n");
    const int N = 4800;
    auto run = [&] (bool ref) {
        Engine e; e.setSampleRate (kRate);
        Controller c (e);
        GraphSpec g;
        TrackSpec a = impulseTrack ("a", 1000, 0.1f);
        a.sends.push_back (SendSpec { "ret", 0.5f, true });
        g.tracks.push_back (a);
        g.tracks.push_back (impulseTrack ("b", 1000, 0.05f));
        TrackSpec ret; ret.id = "ret";
        g.tracks.push_back (ret);
        CHECK (c.setGraph (g).empty(), "setGraph");
        CHECK (c.setInsert ("a", 0, limiter (false)).empty(), "limiter on a");
        if (ref) CHECK (c.setInsert ("b", 0, limiter (true)).empty(), "bypassed limiter on b");
        CHECK (c.play (0).empty(), "play");
        std::vector<float> l ((size_t) N), r ((size_t) N);
        render (e, l, r, 0, N, 256);
        return l;
    };
    const auto ref = run (true), got = run (false);
    CHECK (firstNonZero (got) == 1000 + kLim, "direct track waits for the return");
    CHECK (maxDiff (ref, got) == 0.0, "send/return path matches the reference exactly");
}

// Latency change while playing: a hosted plugin on "c" reports 500 (C's audio itself is a fixed reference), A's limiter is
// removed mid-play. B is untouched: its impulses come out at the same place before and after; A re-aligns with B.
static void testLatencyChange()
{
    std::printf ("latency change re-aligns, untouched track does not shift\n");
    const int N = 48000;
    Engine e; e.setSampleRate (kRate);
    Controller c (e);
    GraphSpec g;
    TrackSpec a; a.id = "a";
    TrackSpec b; b.id = "b";
    for (int64_t at : { 4000, 30000 })
    {
        Clip k; k.start = at; k.length = 1; k.source = Source::Click; k.amp = 0.1f; a.clips.push_back (k);
        k.amp = 0.05f; b.clips.push_back (k);
    }
    g.tracks.push_back (a);
    g.tracks.push_back (b);
    g.tracks.push_back (TrackSpec { });
    g.tracks.back().id = "c";
    CHECK (c.setGraph (g).empty(), "setGraph");
    CHECK (c.setInsert ("a", 0, limiter (false)).empty(), "limiter on a");
    CHECK (c.setPluginLatency ("c", 500).empty(), "plugin latency on c");
    CHECK (c.pdcTotal() == 500, "total = the hosted plugin's latency");
    CHECK (c.play (0).empty(), "play");
    std::vector<float> l ((size_t) N), r ((size_t) N);
    render (e, l, r, 0, 20000, 512);
    const uint64_t before = c.pdcReplanCount();
    CHECK (c.setInsert ("a", 0, InsertSpec {}).empty(), "limiter removed while playing");
    CHECK (c.pdcReplanCount() == before + 1 && c.pdcTotal() == 500, "re-planned once, total unchanged");
    InsertSpec same; // same type again: no re-plan
    CHECK (c.setInsert ("a", 0, same).empty() && c.pdcReplanCount() == before + 1, "unchanged latency: no re-plan");
    render (e, l, r, 20000, N, 512);
    // Expected: both impulses (A + B summed) at 4500 and at 30500, silence elsewhere.
    int hits = 0; bool stray = false;
    for (int i = 0; i < N; ++i)
        if (l[(size_t) i] != 0.0f) { if (i == 4500 || i == 30500) ++hits; else stray = true; }
    CHECK (hits == 2 && ! stray, "A and B land together at +500 before and after the change");
    CHECK (std::fabs (l[4500] - l[30500]) < 1e-6f, "same summed level before and after");
}

// R12b low-latency record mode: planner rules.
static void testLowLatencyPlanner()
{
    std::printf ("low-latency planner\n");
    using namespace mmpdc;
    { // live track parallel to a 512-sample track: normal waits 512, low-latency does not; the other track is unchanged
        std::vector<TrackIn> in (2);
        in[1].latency = 512;
        const Plan normal = plan (in);
        CHECK (normal.tracks[0].outDelay == 512 && normal.liveLatency == 0, "normal: live signal waits for the slow track");
        in[0].live = true;
        const Plan low = plan (in);
        CHECK (low.tracks[0].outDelay == 0 && low.tracks[1].outDelay == 0 && low.total == 512 && low.liveLatency == 0, "low: live path undelayed, total kept");
        in[0].live = false;
        const Plan back = plan (in);
        CHECK (back.tracks[0].outDelay == normal.tracks[0].outDelay && back.total == normal.total && back.active == normal.active, "live flag off: normal plan again");
    }
    { // live A(100) -> bus(50) -> master, B(300) -> bus, C(0) -> master
        std::vector<TrackIn> in (4);
        in[0].latency = 100; in[0].outTo = 3; in[0].live = true;
        in[1].latency = 300; in[1].outTo = 3;
        in[3].latency = 50;
        const Plan p = plan (in);
        CHECK (p.tracks[0].outDelay == 0 && p.tracks[1].outDelay == 0 && p.tracks[3].outDelay == 0, "live path and its bus never wait");
        CHECK (p.liveLatency == 150, "live latency = own path latency 100 + 50");
        CHECK (p.total == 350 && p.tracks[2].outDelay == 350, "total still covers the slow track through the live bus (nothing after M)");
        CHECK (p.tracks[3].out == 150 && p.tracks[3].arrival == 0, "live bus reports the live content's position");
    }
    { // a live voice keys a compressor track: no waiting for the key, never a negative delay
        std::vector<TrackIn> in (2);
        in[0].latency = 200; in[0].live = true;
        in[1].latency = 64; in[1].keys.push_back ({ 0, 64 });
        const Plan p = plan (in);
        CHECK (p.tracks[1].arrival == 0 && p.tracks[1].srcDelay == 0 && p.tracks[1].keyDelay[0] == 0, "a live key never delays the keyed track");
        CHECK (p.total == 200 && p.tracks[1].outDelay == 136 && p.tracks[0].outDelay == 0 && p.liveLatency == 200, "other tracks align to the total");
    }
    { // a live track into a folder (no output): no live latency at the master, nothing else changes
        std::vector<TrackIn> in (2);
        in[0].outTo = -2; in[0].live = true;
        in[1].latency = 80;
        const Plan p = plan (in);
        CHECK (p.liveLatency == 0 && p.total == 80 && p.tracks[1].outDelay == 0, "folder live path");
    }
}

// R12b: measured on the engine. "b" (impulse at 1000) carries a limiter (72), "c" a hosted plugin reporting 500, the live
// track (impulse at 2000) optionally its own limiter. Where each impulse lands at the master is the measured latency.
static void testLowLatencyEngine()
{
    std::printf ("low-latency record mode on the engine (measured)\n");
    const int N = 9600;
    auto run = [&] (bool low, bool liveLimiter, int block, int& liveAt, int& bAt, int32_t& total, int32_t& liveLat) {
        Engine e; e.setSampleRate (kRate);
        Controller c (e);
        GraphSpec g;
        g.tracks.push_back (impulseTrack ("live", 2000, 0.1f));
        g.tracks.push_back (impulseTrack ("b", 1000, 0.05f));
        g.tracks.push_back (TrackSpec { });
        g.tracks.back().id = "c";
        CHECK (c.setGraph (g).empty(), "setGraph");
        CHECK (c.setInsert ("b", 0, limiter (false)).empty(), "limiter on b");
        if (liveLimiter) CHECK (c.setInsert ("live", 0, limiter (false)).empty(), "limiter on live");
        CHECK (c.setPluginLatency ("c", 500).empty(), "plugin latency on c");
        if (low) CHECK (c.setLowLatency (true, { "live", "unknown-id" }).empty() && c.lowLatency(), "low-latency on");
        total = c.pdcTotal();
        liveLat = c.liveLatency();
        CHECK (c.play (0).empty(), "play");
        std::vector<float> l ((size_t) N), r ((size_t) N);
        gAllocs.store (0);
        render (e, l, r, 0, N, block, true);
        CHECK (gAllocs.load() == 0, "no allocation in render (low-latency mode)");
        liveAt = bAt = -1;
        for (int i = 0; i < N; ++i)
            if (l[(size_t) i] != 0.0f) { if (i < 1800 && bAt < 0) bAt = i; else if (i >= 1800 && liveAt < 0) liveAt = i; } // b lands < 1800, live >= 2000
    };
    std::printf ("  | mode   | live fx | block | live lands | live latency (samples / ms @48k) | other track | graph total |\n");
    for (int block : { 64, 480, 4096 })
        for (bool liveLimiter : { false, true })
            for (bool low : { false, true })
            {
                int liveAt = 0, bAt = 0; int32_t total = 0, liveLat = 0;
                run (low, liveLimiter, block, liveAt, bAt, total, liveLat);
                const int ownLat = liveLimiter ? kLim : 0;
                const int expectLive = 2000 + (low ? ownLat : 500);
                std::printf ("  | %-6s | %-7s | %5d | %10d | %5d / %5.2f | %11d | %11d |\n", low ? "low" : "normal", liveLimiter ? "limiter" : "none",
                             block, liveAt, liveAt - 2000, (liveAt - 2000) / 48.0, bAt, (int) total);
                CHECK (liveAt == expectLive, "live impulse lands after its own path latency (low) / the graph total (normal)");
                CHECK (liveLat == (low ? ownLat : 500), "liveLatency() reports the measured value");
                CHECK (bAt == 1500 && total == 500, "the other tracks stay aligned at the graph total");
            }
}

// R12b: switching the mode off while playing restores the normal plan exactly (same output as an engine never switched).
static void testLowLatencyRestore()
{
    std::printf ("low-latency mode off restores the normal plan\n");
    const int N = 48000;
    auto run = [&] (bool everOn, std::vector<float>& l) {
        Engine e; e.setSampleRate (kRate);
        Controller c (e);
        GraphSpec g;
        TrackSpec live; live.id = "live";
        for (int64_t at : { 4000, 30000 }) { Clip k; k.start = at; k.length = 1; k.source = Source::Click; k.amp = 0.1f; live.clips.push_back (k); }
        g.tracks.push_back (live);
        g.tracks.push_back (TrackSpec { });
        g.tracks.back().id = "c";
        CHECK (c.setGraph (g).empty(), "setGraph");
        CHECK (c.setPluginLatency ("c", 500).empty(), "plugin latency on c");
        if (everOn) CHECK (c.setLowLatency (true, { "live" }).empty(), "on");
        CHECK (c.play (0).empty(), "play");
        std::vector<float> r ((size_t) N);
        l.assign ((size_t) N, 0.0f);
        render (e, l, r, 0, 20000, 512);
        if (everOn)
        {
            const uint64_t before = c.pdcReplanCount();
            CHECK (c.setLowLatency (true, { "live" }).empty() && c.pdcReplanCount() == before, "same mode again: no re-plan");
            CHECK (c.setLowLatency (false, { "live" }).empty() && ! c.lowLatency() && c.lowLatencyTracks().empty(), "off (ids dropped)");
            CHECK (c.pdcReplanCount() == before + 1 && c.pdcTotal() == 500 && c.liveLatency() == 500, "re-planned once to the normal plan");
        }
        render (e, l, r, 20000, N, 512);
    };
    std::vector<float> got, ref;
    run (true, got);
    run (false, ref);
    CHECK (got[4000] != 0.0f && firstNonZero (got) == 4000, "while on: live impulse undelayed");
    CHECK (ref[4500] != 0.0f, "reference: compensated");
    double diff = 0;
    for (int i = 24000; i < N; ++i) diff = std::max (diff, (double) std::fabs (got[(size_t) i] - ref[(size_t) i]));
    CHECK (diff == 0.0 && got[30500] != 0.0f, "after off: sample-exact with an engine that was never switched");
}

int main()
{
    testPlanner();
    testParallelAlignment();
    testSendsAndReturns();
    testLatencyChange();
    testLowLatencyPlanner();
    testLowLatencyEngine();
    testLowLatencyRestore();
    if (gFailed == 0) std::printf ("all PDC tests passed\n");
    else std::printf ("%d PDC check(s) FAILED\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}
