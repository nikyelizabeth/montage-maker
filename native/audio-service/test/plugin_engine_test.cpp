// DAW-E3a2 cp2 (docs/spec/2026-11-05-plugin-host-design.md section 14): a hosted plugin insert in the real-time engine.
// The real mm-plugin-host.exe child (trusted containment) hosts the test-only Mirage Stub Gain VST3 (gain 0.5); the engine
// (src/RtEngine.h, no device: a paced thread calls render()) runs it on track "a" through mmph::PluginInsert, after the
// built-in chain. Track "a" is panned hard left, track "b" hard right, and a reference engine without the plugin gives the
// expected signal. Checks:
//   - left = 0.5 x reference delayed by exactly the slot latency (2 x blockFrames: block adapter + handoff), also with
//     callbacks cut into segments of other sizes;
//   - right (track "b") equals the reference all the time, also while the host is killed and restarted;
//   - host killed: left = the dry line of the same latency (never stale data), crash detected, restarted, stays bypassed
//     until re-enabled; dry/wet 0.5 glides to 0.75 x; user bypass -> dry;
//   - render() makes no allocation.
//   mm-plugin-engine-test.exe <path to MirageStubGain.vst3>      exit 0 = all passed
#define NOMINMAX
#include "../src/RtEngine.h"
#include "../src/OfflineRender.h"
#include "../src/PluginHostSupervisor.h"
#include <timeapi.h>

#include <atomic>
#include <chrono>
#include <cstring>
#include <functional>
#include <memory>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <new>
#include <string>
#include <thread>
#include <vector>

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

constexpr uint32_t kFrames = 256;              // handoff block (= the device buffer size in the service)
constexpr int kLat = 2 * (int) kFrames;         // slot latency
constexpr int kTotal = 48000 * 12;              // frames rendered at most

static std::wstring exeDir()
{
    wchar_t b[MAX_PATH]; DWORD n = GetModuleFileNameW (nullptr, b, MAX_PATH);
    std::wstring p (b, n);
    return p.substr (0, p.find_last_of (L'\\'));
}

static mmrt::Clip sine (int64_t len, float f, float a) { mmrt::Clip c; c.start = 0; c.length = len; c.source = mmrt::Source::Sine; c.freq = f; c.amp = a; return c; }
static mmrt::GraphSpec graph()
{
    mmrt::GraphSpec g;
    mmrt::TrackSpec a; a.id = "a"; a.gain = 1.0f; a.pan = -1.0f; a.clips = { sine (kTotal, 220.0f, 0.5f) };
    mmrt::TrackSpec b; b.id = "b"; b.gain = 1.0f; b.pan = 1.0f; b.clips = { sine (kTotal, 330.0f, 0.5f) };
    g.tracks.push_back (a); g.tracks.push_back (b);
    return g;
}

// Callback sizes: alternating 100 / 156 frames (segments not aligned to the handoff block) or whole blocks.
static int callbackSize (int i, bool split) { return split ? (i % 2 == 0 ? 100 : 156) : (int) kFrames; }

struct Run
{
    std::vector<float> l, r;
    std::atomic<int> done { 0 };
    Run() : l ((size_t) kTotal, 0.0f), r ((size_t) kTotal, 0.0f) {}
};

// Classifies the left channel of handoff block k (frames [k*kFrames, (k+1)*kFrames)) against the reference.
enum class Cls { Wet, Dry, Mix75, Other };
static Cls classify (const Run& o, const std::vector<float>& ref, int k)
{
    const int f0 = k * (int) kFrames;
    bool wet = true, dry = true, m75 = true;
    for (int i = f0; i < f0 + (int) kFrames; ++i)
    {
        const float x = ref[(size_t) (i - kLat)];
        if (std::fabs (o.l[(size_t) i] - 0.5f * x) > 2e-5f) wet = false;
        if (std::fabs (o.l[(size_t) i] - x) > 2e-5f) dry = false;
        if (std::fabs (o.l[(size_t) i] - 0.75f * x) > 2e-5f) m75 = false;
    }
    return wet ? Cls::Wet : dry ? Cls::Dry : m75 ? Cls::Mix75 : Cls::Other;
}
struct Tally { int wet = 0, dry = 0, m75 = 0, other = 0; };
static Tally tally (const Run& o, const std::vector<float>& ref, int fromFrame, int toFrame)
{
    Tally t;
    for (int k = (fromFrame + (int) kFrames - 1) / (int) kFrames; (k + 1) * (int) kFrames <= toFrame; ++k)
    {
        if (k * (int) kFrames < kLat + (int) kFrames) continue;
        switch (classify (o, ref, k)) { case Cls::Wet: ++t.wet; break; case Cls::Dry: ++t.dry; break; case Cls::Mix75: ++t.m75; break; default: ++t.other; }
    }
    return t;
}
static void print (const char* what, const Tally& t) { std::printf ("  %s: wet %d dry %d mix75 %d other %d\n", what, t.wet, t.dry, t.m75, t.other); }

static void runCase (const std::wstring& stub, bool split)
{
    std::printf ("engine track chain with the stub gain plugin, callbacks %s\n", split ? "split 100/156 (segments not aligned)" : "of one handoff block");
    // reference: same graph, no plugin
    std::vector<float> refL ((size_t) kTotal), refR ((size_t) kTotal);
    {
        mmrt::Engine e; e.setSampleRate (48000.0); mmrt::Controller c (e); c.setGraph (graph()); c.play (0);
        for (int f = 0, i = 0; f < kTotal; ++i) { const int n = std::min (callbackSize (i, split), kTotal - f); e.render (refL.data() + f, refR.data() + f, n); f += n; }
    }

    mmrt::Engine e; e.setSampleRate (48000.0);
    mmrt::Controller c (e);
    CHECK (c.setGraph (graph()).empty(), "graph");
    const int node = c.nodeOf ("a");
    CHECK (node >= 0 && c.nodeOf ("@master") == mmrt::kMaxTracks && c.nodeOf ("zz") == -1, "nodeOf");

    mmph::HostedSlot slot;
    mmph::HostConfig hc; hc.channels = 2; hc.blockFrames = kFrames; hc.rate = 48000;
    mmph::HostLaunch hl; hl.hostExe = exeDir() + L"\\mm-plugin-host.exe"; hl.pluginPath = stub; hl.sandboxed = false; hl.memoryLimitMb = 1024;
    CHECK (slot.configure (hc, hl), "configure");
    const auto st = slot.start();
    std::printf ("  host: %s %ls\n", mmph::hostStateName (st), slot.lastError.c_str());
    CHECK (st == mmph::HostState::Ready, "host ready");
    if (st != mmph::HostState::Ready) return;
    mmph::PluginInsert ins;
    ins.prepare (&slot.client, 2, kFrames);
    CHECK (ins.latencySamples() == (uint32_t) kLat, "slot latency = 2 x blockFrames");
    mmph::PluginInsert mono; mono.prepare (&slot.client, 1, kFrames);
    CHECK (e.setPluginInsert (node, 0, &mono) == &mono && e.pluginInsert (node, 0) == nullptr, "mono insert refused (engine is stereo)");
    CHECK (e.setPluginInsert (node, 4, &ins) == &ins, "slot index out of range refused");
    CHECK (e.setPluginInsert (node, 0, &ins) == nullptr && e.pluginInsert (node, 0) == &ins, "insert published");
    c.play (0);

    Run o;
    std::atomic<bool> stop { false };
    std::thread audio ([&] {
        for (int f = 0, i = 0; f < kTotal && ! stop.load(); ++i)
        {
            const int n = std::min (callbackSize (i, split), kTotal - f);
            { gRtGuard = true; e.render (o.l.data() + f, o.r.data() + f, n); gRtGuard = false; }
            f += n;
            o.done.store (f);
            if (! split || i % 2 == 1) Sleep (4); // ~one handoff block per 4-5 ms
        }
    });
    auto at = [&] { return o.done.load(); };
    auto waitFor = [&] (int frames) { const int until = at() + frames; while (at() < until && at() < kTotal) Sleep (2); };

    waitFor (48000 / 2);
    const int t0 = at();
    Tally running = tally (o, refL, 0, t0);
    print ("running", running);
    const int blocks0 = running.wet + running.dry + running.m75 + running.other;
    CHECK (blocks0 > 40, "rendered");
    CHECK (running.wet * 10 >= blocks0 * 8, "at least 80% of blocks exactly 0.5 x the input delayed by 2 x blockFrames");
    CHECK (running.other == 0 || running.other <= (int) slot.client.counters.fades.load() + 2, "no block other than wet/dry except counted fades");

    slot.kill();
    waitFor (48000 / 4);
    const int t1 = at();
    waitFor (48000 / 4);
    const int t2 = at();
    Tally dead = tally (o, refL, t1, t2);
    print ("host killed", dead);
    CHECK (dead.wet == 0 && dead.other == 0 && dead.dry > 10, "killed host: dry line of the same latency, no stale data");
    const auto after = slot.poll (2000, true);
    std::printf ("  poll -> %s, crashes %u, restarts %u\n", mmph::hostStateName (after), slot.crashes, slot.restarts);
    CHECK (slot.crashes == 1 && after == mmph::HostState::Ready && slot.restarts == 1, "crash detected, host restarted");
    waitFor (48000 / 4);
    const int t3 = at();
    waitFor (48000 / 4);
    Tally bypassed = tally (o, refL, t3, at());
    print ("restarted, forced bypass", bypassed);
    CHECK (bypassed.wet == 0 && bypassed.dry > 10, "blamed plugin stays bypassed until re-enabled");

    slot.client.forceBypass.store (false); // the user's "Re-enable"
    waitFor (48000 / 8);
    const int t4 = at();
    waitFor (48000 / 4);
    Tally again = tally (o, refL, t4, at());
    print ("re-enabled", again);
    CHECK (again.wet > 10, "re-enabled: processed by the restarted host");

    slot.client.mix.store (0.5f); // dry/wet 50 %: 0.5 x dry + 0.5 x (0.5 x dry) = 0.75 x
    waitFor (48000 / 8);
    const int t5 = at();
    waitFor (48000 / 4);
    Tally mixed = tally (o, refL, t5, at());
    print ("dry/wet 0.5", mixed);
    CHECK (mixed.m75 > 10 && mixed.wet == 0, "dry/wet 0.5 -> 0.75 x input");

    slot.client.userBypass.store (true);
    waitFor (48000 / 8);
    const int t6 = at();
    waitFor (48000 / 4);
    Tally ub = tally (o, refL, t6, at());
    print ("user bypass", ub);
    CHECK (ub.dry > 10 && ub.wet == 0 && ub.m75 == 0, "user bypass -> dry line (same latency)");

    stop.store (true);
    audio.join();
    const int end = at();
    // track "b" (right) never changed, through every phase including the dead host
    float maxR = 0.0f;
    for (int i = 0; i < end; ++i) maxR = std::max (maxR, std::fabs (o.r[(size_t) i] - refR[(size_t) i]));
    std::printf ("  track b max difference %.3g over %d frames\n", (double) maxR, end);
    CHECK (maxR <= 1e-6f, "other track unaffected (also while the host was dead)");
    std::printf ("  allocations in render(): %ld\n", gAllocs.load());
    CHECK (gAllocs.load() == 0, "no allocation in render()");
    CHECK (e.setPluginInsert (node, 0, nullptr) == &ins && e.pluginInsert (node, 0) == nullptr, "insert removed");
    slot.stop();
}

// ---- DAW-E3a2 cp4: offline render (lockstep, zero latency) ---------------------------------------------------------------
constexpr int kOffLen = 48000 * 2;

// Renders the whole range as float32; returns false when the render failed (`why` = OfflineRender::failure()).
static bool renderAll (mmrt::OfflineRender& o, std::vector<float>& l, std::vector<float>& r, std::string& why, const std::function<void (int64_t)>& between = {})
{
    l.clear(); r.clear();
    while (! o.done())
    {
        if (between) between (o.renderedFrames());
        std::vector<uint8_t> pcm;
        const auto n = o.pull (mmrt::OfflineRender::kPullFrames, pcm);
        if (o.feedFailed() || n < 1) { why = o.failure(); return false; }
        for (int64_t i = 0; i < n; ++i)
        {
            float a, b;
            std::memcpy (&a, pcm.data() + (size_t) i * 8, 4);
            std::memcpy (&b, pcm.data() + (size_t) i * 8 + 4, 4);
            l.push_back (a); r.push_back (b);
        }
    }
    return true;
}

static std::shared_ptr<mmph::SlotRunner> offlineRunner (const std::wstring& stub, float mix)
{
    mmph::HostLaunch hl; hl.hostExe = exeDir() + L"\\mm-plugin-host.exe"; hl.pluginPath = stub; hl.sandboxed = false; hl.memoryLimitMb = 1024;
    auto r = std::make_shared<mmph::SlotRunner> ("a", 0, 0u, hl, INVALID_HANDLE_VALUE);
    r->offline = true;
    r->host.client.mix.store (mix);
    mmph::HostConfig c; c.channels = 2; c.blockFrames = (uint32_t) mmph::kMaxBlock; c.rate = 48000;
    r->reconfigure (c);
    for (int i = 0; i < 2000 && ! r->readyNow(); ++i) Sleep (10);
    return r;
}

static void offlineCase (const std::wstring& stub)
{
    std::printf ("offline render with the stub gain plugin (lockstep)\n");
    mmrt::OfflineSpec spec; spec.sampleRate = 48000; spec.start = 0; spec.length = kOffLen; spec.bitDepth = 32;
    const auto g = graph();
    std::vector<float> refL, refR, l, r;
    std::string why;
    {
        mmrt::OfflineRender o;
        CHECK (o.begin (g, nullptr, spec).empty(), "reference render begins");
        CHECK (renderAll (o, refL, refR, why), "reference render");
    }
    for (const float mix : { 1.0f, 0.5f })
    {
        mmrt::OfflineRender o;
        CHECK (o.begin (g, nullptr, spec).empty(), "plugin render begins");
        auto runner = offlineRunner (stub, mix);
        CHECK (runner->readyNow(), "offline host ready");
        if (! runner->readyNow()) return;
        CHECK (runner->insert.latencySamples() == 0, "lockstep slot has no latency");
        CHECK (o.attachPlugin ("zz", 0, &runner->insert) == "unknown track", "unknown track refused");
        CHECK (o.attachPlugin ("a", 0, &runner->insert).empty(), "plugin attached");
        o.hold (runner);
        const bool ok = renderAll (o, l, r, why);
        CHECK (ok && (int) l.size() == kOffLen, "plugin render complete");
        if (! ok) { std::printf ("  failed: %s\n", why.c_str()); return; }
        const float want = mix == 1.0f ? 0.5f : 0.75f;
        float maxL = 0.0f, maxR = 0.0f;
        for (int i = 0; i < kOffLen; ++i)
        {
            maxL = std::max (maxL, std::fabs (l[(size_t) i] - want * refL[(size_t) i]));
            maxR = std::max (maxR, std::fabs (r[(size_t) i] - refR[(size_t) i]));
        }
        std::printf ("  mix %.2f: left vs %.2f x reference max diff %.3g, right max diff %.3g\n", (double) mix, (double) want, (double) maxL, (double) maxR);
        CHECK (maxL <= 2e-6f, "left = gain x reference, aligned (no latency)");
        CHECK (maxR <= 1e-6f, "other track unchanged");
    }
    {
        // host killed mid-render: the render fails with a visible reason (never a silent bypass or a dry hole)
        mmrt::OfflineRender o;
        CHECK (o.begin (g, nullptr, spec).empty(), "failing render begins");
        auto runner = offlineRunner (stub, 1.0f);
        CHECK (runner->readyNow() && o.attachPlugin ("a", 0, &runner->insert).empty(), "attached");
        mmph::SlotRunner* raw = runner.get();
        o.hold (runner);
        bool killed = false;
        why.clear();
        const auto t0 = std::chrono::steady_clock::now();
        const bool ok = renderAll (o, l, r, why, [&] (int64_t done) { if (! killed && done >= kOffLen / 2) { raw->killHost(); killed = true; Sleep (300); } });
        const auto ms = std::chrono::duration_cast<std::chrono::milliseconds> (std::chrono::steady_clock::now() - t0).count();
        std::printf ("  killed host: ok=%d after %lld ms, reason \"%s\", rendered %lld\n", ok ? 1 : 0, (long long) ms, why.c_str(), (long long) o.renderedFrames());
        CHECK (! ok && why == "plugin failed: a slot 0 (no answer)", "render fails naming track + slot");
        CHECK (o.renderedFrames() < kOffLen, "nothing after the failure is delivered");
        CHECK (ms < 6000, "failure within the 2 s block deadline (+ start)");
        o.end();
        CHECK (! o.active(), "render ended, runner released");
    }
}

// ---- DAW-E6-2 cp1: offline render uses the same PDC as live playback -----------------------------------------------------
// The latency stub delays its input by exactly 512 samples and reports 512. Track "a" (left) runs it, track "b" (right) is
// direct. Offline: the master is aligned and the export starts on the timeline (the PDC total is rendered and dropped), so
// both channels equal the no-plugin reference exactly. Live (paced engine, real-time handoff): the master is late by the
// reported total (slot handoff 2 x blockFrames + 512) and live[k + total] equals offline[k].
static void pdcParityCase (const std::wstring& latStub)
{
    std::printf ("PDC parity: latency stub (512) on track a, track b direct\n");
    mmrt::OfflineSpec spec; spec.sampleRate = 48000; spec.start = 0; spec.length = kOffLen; spec.bitDepth = 32;
    const auto g = graph();
    std::vector<float> refL, refR, l, r;
    std::string why;
    {
        mmrt::OfflineRender o;
        CHECK (o.begin (g, nullptr, spec).empty() && renderAll (o, refL, refR, why), "reference render");
    }
    {
        mmrt::OfflineRender o;
        CHECK (o.begin (g, nullptr, spec).empty(), "pdc render begins");
        auto runner = offlineRunner (latStub, 1.0f);
        CHECK (runner->readyNow(), "latency stub host ready");
        if (! runner->readyNow()) return;
        std::printf ("  offline slot latency %d\n", runner->latencyNow());
        CHECK (runner->latencyNow() == 512, "lockstep slot latency = the plugin's own 512");
        CHECK (o.attachPlugin ("a", 0, &runner->insert).empty(), "attached");
        o.addPluginLatency ("a", runner->latencyNow());
        o.hold (runner);
        const bool ok = renderAll (o, l, r, why);
        CHECK (ok && (int) l.size() == kOffLen, "pdc render complete");
        if (! ok) { std::printf ("  failed: %s\n", why.c_str()); return; }
        float maxL = 0.0f, maxR = 0.0f;
        for (int i = 0; i < kOffLen; ++i)
        {
            maxL = std::max (maxL, std::fabs (l[(size_t) i] - refL[(size_t) i]));
            maxR = std::max (maxR, std::fabs (r[(size_t) i] - refR[(size_t) i]));
        }
        std::printf ("  offline: pre-roll %lld, total %d, left max diff %.3g, right max diff %.3g\n", (long long) o.preRollFrames(), o.pdcTotal(), (double) maxL, (double) maxR);
        CHECK (o.preRollFrames() == 512 && o.pdcTotal() == 512, "offline total = the plugin's 512, rendered and dropped");
        CHECK (maxL == 0.0f && maxR == 0.0f, "offline: both tracks aligned on the timeline, exact");
    }
    // live
    mmrt::Engine e; e.setSampleRate (48000.0);
    mmrt::Controller c (e);
    mmph::HostedSlot slot;
    mmph::HostConfig hc; hc.channels = 2; hc.blockFrames = kFrames; hc.rate = 48000;
    mmph::HostLaunch hl; hl.hostExe = exeDir() + L"\\mm-plugin-host.exe"; hl.pluginPath = latStub; hl.sandboxed = false; hl.memoryLimitMb = 1024;
    CHECK (slot.configure (hc, hl) && slot.start() == mmph::HostState::Ready, "live host ready");
    if (slot.state != mmph::HostState::Ready) return;
    mmph::PluginInsert ins;
    ins.prepare (&slot.client, 2, kFrames);
    const int32_t live = (int32_t) ins.latencySamples() + slot.latency();
    CHECK (c.setPluginLatency ("a", live).empty() && c.setGraph (graph()).empty(), "live graph with plugin latency");
    CHECK (e.setPluginInsert (c.nodeOf ("a"), 0, &ins) == nullptr, "live insert published");
    const int total = c.pdcTotal();
    std::printf ("  live: slot latency %d, total %d\n", live, total);
    CHECK (live == kLat + 512 && total == live, "live total = handoff 2 x blockFrames + 512");
    c.play (0);
    Run o;
    for (int f = 0; f < kOffLen + total;)
    {
        const int n = std::min ((int) kFrames, kOffLen + total - f);
        e.render (o.l.data() + f, o.r.data() + f, n);
        f += n;
        Sleep (4);
    }
    int blocks = 0, exact = 0;
    float maxR = 0.0f;
    for (int k = 0; (k + 1) * (int) kFrames <= kOffLen; ++k)
    {
        bool same = true;
        for (int i = k * (int) kFrames; i < (k + 1) * (int) kFrames; ++i)
        {
            if (o.l[(size_t) (i + total)] != l[(size_t) i]) same = false;
            maxR = std::max (maxR, std::fabs (o.r[(size_t) (i + total)] - r[(size_t) i]));
        }
        ++blocks;
        exact += same ? 1 : 0;
    }
    std::printf ("  live vs offline after %d: left blocks exact %d/%d (late host blocks %llu), right max diff %.3g\n", total, exact, blocks,
                 (unsigned long long) slot.client.counters.hostLate.load(), (double) maxR);
    CHECK (maxR == 0.0f, "live direct track = offline after the total, exact");
    CHECK (exact * 100 >= blocks * 95, "live plugin track = offline after the total (>= 95% of blocks exact; late host blocks are dry)");
    e.setPluginInsert (c.nodeOf ("a"), 0, nullptr);
    slot.stop();
}

int wmain (int argc, wchar_t** argv)
{
    if (argc != 2 && argc != 3) { std::printf ("usage: mm-plugin-engine-test <MirageStubGain.vst3> [<MirageStubLatency.vst3>]\n"); return 2; }
    timeBeginPeriod (1);
    if (argc == 3) pdcParityCase (argv[2]);
    offlineCase (argv[1]);
    runCase (argv[1], false);
    gAllocs.store (0);
    runCase (argv[1], true);
    std::printf (gFailed ? "FAILED: %d check(s)\n" : "ALL PASSED\n", gFailed);
    return gFailed ? 1 : 0;
}
