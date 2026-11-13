// Headless tests for the service <-> plugin-host block exchange (src/PluginHandoff.h, task DAW-E3). No JUCE, no device,
// no child process: the "host" is a HandoffServer driven by the test (synchronously, or on a thread), processing with a
// stub effect of known gain. mm-plugin-handoff-test.exe, exit code 0 = all passed.
#include "../src/PluginHandoff.h"

#include <chrono>
#include <condition_variable>
#include <cstdio>
#include <cstdlib>
#include <limits>
#include <mutex>
#include <new>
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

using namespace mmph;

constexpr uint32_t kFrames = 256;
constexpr float kGain = 0.5f;

struct Region
{
    RegionView v;
    std::vector<uint8_t> mem;
    Region (uint32_t ch, uint32_t frames, uint32_t gen, uint32_t midi = 0)
    {
        v.lay.channels = ch; v.lay.blockFrames = frames; v.lay.slots = 4; v.lay.maxMidi = midi; v.lay.generation = gen;
        if (! v.lay.compute()) std::abort();
        mem.assign (v.lay.total + 64, 0);
        v.base = reinterpret_cast<uint8_t*> ((reinterpret_cast<uintptr_t> (mem.data()) + 63) & ~(uintptr_t) 63);
        v.initialise();
    }
};

static void gainProc (float* const* io, int nch, int n, const MidiEvt*, int)
{
    for (int c = 0; c < nch; ++c) for (int i = 0; i < n; ++i) io[c][i] *= kGain;
}

// Synchronous host: the post callback processes immediately unless the test made it "late" or "dead".
struct SyncHost
{
    HandoffServer server;
    int skipPosts = 0; // the host sleeps through this many wake-ups (then catches up in order)
    bool dead = false;
    explicit SyncHost (const RegionView& v) : server (v) {}
    static void post (void* ctx)
    {
        auto* h = static_cast<SyncHost*> (ctx);
        if (h->dead) return;
        if (h->skipPosts > 0) { --h->skipPosts; return; }
        h->server.pump (gainProc);
    }
};

// Deterministic input: block b, channel c, frame i.
static float sig (uint64_t b, int c, int i) { return 0.25f * std::sin (0.013f * (float) (b * kFrames + (uint64_t) i) + (float) c); }

struct Blk { std::vector<float> ch[2]; float* p[2]; Blk() { for (int c = 0; c < 2; ++c) { ch[c].assign (kMaxBlock, 0.0f); p[c] = ch[c].data(); } } };

static void fill (Blk& b, uint64_t idx, int n) { for (int c = 0; c < 2; ++c) for (int i = 0; i < n; ++i) b.ch[c][(size_t) i] = sig (idx, c, i); }

static bool equalsBlock (const Blk& out, uint64_t srcIdx, float gain, int from, int n, float tol = 1e-7f)
{
    for (int c = 0; c < 2; ++c)
        for (int i = from; i < n; ++i)
            if (std::fabs (out.ch[c][(size_t) i] - gain * sig (srcIdx, c, i)) > tol) return false;
    return true;
}

static void testStubGainRealtime()
{
    std::printf ("stub gain effect, on-time host: output = gain x input delayed by one block, 32-sample fade-in\n");
    Region r (2, kFrames, 1);
    SyncHost host (r.v);
    HandoffClient cl; cl.prepare (2, kFrames, false); cl.attach (&r.v, &SyncHost::post, &host);
    Blk b;
    fill (b, 0, kFrames); cl.process (b.p, kFrames);
    CHECK (equalsBlock (b, 0, 0.0f, 0, kFrames), "block 0: dry line holds silence (one block latency)");
    fill (b, 1, kFrames); cl.process (b.p, kFrames);
    CHECK (equalsBlock (b, 0, kGain, kFade, kFrames), "block 1 after the fade: exactly gain x block 0");
    CHECK (! equalsBlock (b, 0, kGain, 0, 4), "block 1 starts from the dry signal (fade in)");
    for (uint64_t k = 2; k < 50; ++k) { fill (b, k, kFrames); cl.process (b.p, kFrames); }
    CHECK (equalsBlock (b, 48, kGain, 0, kFrames), "steady state: bit-exact gain x previous block");
    CHECK (cl.counters.hostLate.load() == 0, "no late blocks");
    CHECK (cl.counters.fades.load() == 1, "one transition (fade in)");
    CHECK (cl.latencySamples() == kFrames, "reported latency = one block");
}

static void testLateBlockBypass()
{
    std::printf ("late host block: that block is the dry line (same latency), counted, no stale data; then fades back\n");
    Region r (2, kFrames, 1);
    SyncHost host (r.v);
    HandoffClient cl; cl.prepare (2, kFrames, false); cl.attach (&r.v, &SyncHost::post, &host);
    Blk b;
    for (uint64_t k = 0; k < 10; ++k) { fill (b, k, kFrames); cl.process (b.p, kFrames); }
    host.skipPosts = 2;                         // block 10 is not processed before the service needs it (block 11)
    fill (b, 10, kFrames); cl.process (b.p, kFrames);
    CHECK (equalsBlock (b, 9, kGain, 0, kFrames), "block 10 output = processed block 9 (on time)");
    fill (b, 11, kFrames); cl.process (b.p, kFrames);
    CHECK (equalsBlock (b, 10, 1.0f, 0, kFrames), "block 11 output = dry block 10 (host missed it), never repeated data");
    CHECK (cl.counters.hostLate.load() == 1, "one late block counted");
    fill (b, 12, kFrames); cl.process (b.p, kFrames);
    CHECK (equalsBlock (b, 11, kGain, kFade, kFrames), "block 12: host back, gain x block 11 after the fade");
}

static void testCrashAndRestart()
{
    std::printf ("crash injection: host dies mid-run -> service keeps running on the dry line; restart (new generation) recovers\n");
    auto r1 = std::make_unique<Region> (2, kFrames, 1);
    SyncHost h1 (r1->v);
    HandoffClient cl; cl.prepare (2, kFrames, false); cl.attach (&r1->v, &SyncHost::post, &h1);
    Blk b;
    for (uint64_t k = 0; k < 5; ++k) { fill (b, k, kFrames); cl.process (b.p, kFrames); }
    h1.dead = true;                              // host killed mid-run
    for (uint64_t k = 5; k < 40; ++k) { fill (b, k, kFrames); cl.process (b.p, kFrames); }
    CHECK (equalsBlock (b, 38, 1.0f, 0, kFrames), "after the crash the slot is bypassed: dry, delayed by the same block");
    CHECK (cl.counters.hostLate.load() >= 30, "missing blocks counted");
    // control thread: force bypass, build a new region (generation 2) and host, attach
    cl.forceBypass.store (true);
    auto r2 = std::make_unique<Region> (2, kFrames, 2);
    SyncHost h2 (r2->v);
    cl.attach (&r2->v, &SyncHost::post, &h2);
    // a stale host of generation 1 writing gen-1 stamps into the new region is never accepted
    for (uint32_t s = 0; s < 4; ++s) RegionView::stampOf (r2->v.fromHost (s))->stamp.store (stampFor (1, 40 + s));
    h2.dead = true;
    fill (b, 40, kFrames); cl.process (b.p, kFrames);
    fill (b, 41, kFrames); cl.process (b.p, kFrames);
    CHECK (equalsBlock (b, 40, 1.0f, 0, kFrames), "stale generation stamps ignored (dry)");
    h2.dead = false;
    for (uint64_t k = 42; k < 46; ++k) { fill (b, k, kFrames); cl.process (b.p, kFrames); }
    CHECK (equalsBlock (b, 44, 1.0f, 0, kFrames), "forced bypass holds the slot dry while the user has not re-enabled it");
    cl.forceBypass.store (false);
    for (uint64_t k = 46; k < 50; ++k) { fill (b, k, kFrames); cl.process (b.p, kFrames); }
    CHECK (equalsBlock (b, 48, kGain, 0, kFrames), "re-enabled after restart: processed again");
}

static void testSanitise()
{
    std::printf ("host output sanitised: NaN/Inf -> 0, huge values clamped, counted\n");
    Region r (2, kFrames, 1);
    HandoffServer srv (r.v);
    struct Ctx { HandoffServer* s; } ctx { &srv };
    auto post = [] (void* p) {
        static_cast<Ctx*> (p)->s->pump ([] (float* const* io, int nch, int n, const MidiEvt*, int) {
            for (int c = 0; c < nch; ++c) for (int i = 0; i < n; ++i) io[c][i] = i == 0 ? std::nanf ("") : (i == 1 ? 1.0e9f : (i == 2 ? -INFINITY : 0.1f));
        });
    };
    HandoffClient cl; cl.prepare (2, kFrames, false); cl.attach (&r.v, post, &ctx);
    Blk b;
    for (uint64_t k = 0; k < 3; ++k) { fill (b, k, kFrames); cl.process (b.p, kFrames); }
    CHECK (b.ch[0][0] == 0.0f && b.ch[0][2] == 0.0f, "NaN and -Inf became 0");
    CHECK (b.ch[0][1] == kClamp, "1e9 clamped");
    CHECK (std::fabs (b.ch[1][100] - 0.1f) < 1e-7f, "normal samples untouched");
    CHECK (cl.counters.sanitised.load() >= 6, "sanitised samples counted");
}

static void testOddBlockAndNoAlloc()
{
    std::printf ("odd-sized callback -> bypass for that block; process() never allocates\n");
    Region r (2, kFrames, 1);
    SyncHost host (r.v);
    HandoffClient cl; cl.prepare (2, kFrames, false); cl.attach (&r.v, &SyncHost::post, &host);
    Blk b;
    gAllocs = 0; gRtGuard = true;
    for (uint64_t k = 0; k < 20; ++k) { fill (b, k, kFrames); cl.process (b.p, kFrames); }
    fill (b, 20, 100); cl.process (b.p, 100);
    for (uint64_t k = 21; k < 30; ++k) { fill (b, k, kFrames); cl.process (b.p, kFrames); }
    gRtGuard = false;
    CHECK (gAllocs.load() == 0, "no allocation in process()");
    CHECK (cl.counters.oddBlocks.load() == 1, "odd block counted");
    CHECK (equalsBlock (b, 28, kGain, 0, kFrames), "back to processed audio after the odd block");
}

static void testInstrumentAndMidiCap()
{
    std::printf ("instrument: dry path is silence; MIDI reaches the host with offsets, excess dropped and counted\n");
    Region r (2, kFrames, 1, 8);
    HandoffServer srv (r.v);
    static int seenCount = -1; static uint32_t lastOffset = 0;
    auto post = [] (void* p) {
        static_cast<HandoffServer*> (p)->pump ([] (float* const* io, int nch, int n, const MidiEvt* ev, int mc) {
            seenCount = mc; lastOffset = mc > 0 ? ev[mc - 1].offset : 0;
            for (int c = 0; c < nch; ++c) for (int i = 0; i < n; ++i) io[c][i] = mc > 0 ? 0.3f : 0.0f;
        });
    };
    HandoffClient cl; cl.prepare (2, kFrames, true); cl.attach (&r.v, post, &srv);
    Blk b;
    fill (b, 0, kFrames); cl.process (b.p, kFrames);
    CHECK (equalsBlock (b, 0, 0.0f, 0, kFrames), "instrument dry line is silence, not the input");
    MidiEvt ev[12];
    for (int i = 0; i < 12; ++i) ev[i] = MidiEvt { (uint32_t) (i * 10), { 0x90, 60, 100, 3 } };
    ev[11].offset = 99999; // out of range: clamped into the block
    fill (b, 1, kFrames); cl.process (b.p, kFrames, ev, 12);
    CHECK (seenCount == 8, "MIDI capped at the negotiated maximum");
    CHECK (cl.counters.midiDropped.load() == 4, "4 events dropped and counted");
    fill (b, 2, kFrames); cl.process (b.p, kFrames);
    CHECK (std::fabs (b.ch[0][100] - 0.3f) < 1e-7f, "instrument output delivered one block later");
}

static void testLockstep()
{
    std::printf ("offline lockstep: block result returned exactly; a dead host fails the block (no silent bypass)\n");
    Region r (2, kFrames, 1);
    HandoffServer srv (r.v);
    HandoffClient cl; cl.prepare (2, kFrames, false); cl.attach (&r.v, nullptr, nullptr);
    Blk b;
    bool alive = true;
    for (uint64_t k = 0; k < 8; ++k)
    {
        fill (b, k, kFrames);
        const bool ok = cl.processLockstep (b.p, kFrames, [&] { if (alive) srv.pump (gainProc); }, 100);
        CHECK (ok, "lockstep block processed");
        CHECK (equalsBlock (b, k, kGain, 0, kFrames), "offline render equals gain x input, no latency");
    }
    alive = false;
    fill (b, 8, kFrames);
    CHECK (! cl.processLockstep (b.p, kFrames, [] {}, 50), "dead host: lockstep reports failure");
}

static void testThreadedHost()
{
    std::printf ("threaded host (event wake-up): every output block is either exactly processed or exactly dry\n");
    Region r (2, kFrames, 1);
    struct Ev { std::mutex m; std::condition_variable cv; bool sig = false; std::atomic<bool> stop { false }; } ev;
    auto post = [] (void* p) { auto* e = static_cast<Ev*> (p); { std::lock_guard<std::mutex> l (e->m); e->sig = true; } e->cv.notify_one(); };
    std::thread host ([&] {
        HandoffServer srv (r.v);
        while (! ev.stop.load())
        {
            std::unique_lock<std::mutex> l (ev.m);
            ev.cv.wait_for (l, std::chrono::milliseconds (5), [&] { return ev.sig; });
            ev.sig = false; l.unlock();
            srv.pump (gainProc);
        }
    });
    HandoffClient cl; cl.prepare (2, kFrames, false); cl.attach (&r.v, post, &ev);
    Blk b;
    int wetBlocks = 0, dryBlocks = 0, other = 0;
    for (uint64_t k = 0; k < 3000; ++k)
    {
        fill (b, k, kFrames); cl.process (b.p, kFrames);
        if (k > 0)
        {
            if (equalsBlock (b, k - 1, kGain, 0, kFrames)) ++wetBlocks;
            else if (equalsBlock (b, k - 1, 1.0f, 0, kFrames)) ++dryBlocks;
            else ++other; // a fade block
        }
        if (k % 4 == 0) std::this_thread::sleep_for (std::chrono::microseconds (200)); // give the host a period
    }
    ev.stop = true; host.join();
    std::printf ("  wet %d, dry %d, fade %d, late %llu\n", wetBlocks, dryBlocks, other, (unsigned long long) cl.counters.hostLate.load());
    CHECK (wetBlocks > 0, "host processed blocks");
    CHECK ((uint64_t) dryBlocks <= cl.counters.hostLate.load() + 1, "every dry block is a counted late block");
    CHECK ((uint64_t) other <= cl.counters.fades.load(), "partial blocks only at counted transitions");
}

static void testLayoutValidation()
{
    std::printf ("layout validation: out-of-range negotiated values refused; host header mismatch detected\n");
    RegionLayout l; l.channels = 0; CHECK (! l.compute(), "0 channels refused");
    l.channels = 2; l.slots = 3; CHECK (! l.compute(), "non power-of-two slots refused");
    l.slots = 4; l.blockFrames = 8192; CHECK (! l.compute(), "block over cap refused");
    l.blockFrames = 512; l.maxMidi = 5000; CHECK (! l.compute(), "MIDI cap over 1024 refused");
    Region r (2, kFrames, 7);
    RegionView hostView; hostView.base = r.v.base; hostView.lay = r.v.lay;
    CHECK (hostView.matches(), "matching header accepted");
    hostView.lay.generation = 6; CHECK (! hostView.matches(), "wrong generation refused by the host");
    // DAW-E7c2: layout version 4 carries maxParams (derived from the block size, never negotiated)
    hostView.lay.generation = 7;
    CHECK (r.v.lay.maxParams == maxParamsFor (kFrames) && maxParamsFor (256) == 16u * 9u && maxParamsFor (100) == 16u * 5u, "maxParams = 16 x (ceil (frames / 32) + 1)");
    hostView.lay.maxParams = r.v.lay.maxParams - 1; CHECK (! hostView.matches(), "a different maxParams refused by the host");
    hostView.lay.maxParams = r.v.lay.maxParams;
    r.v.header()->version = 4; CHECK (! hostView.matches(), "a version 4 region refused by a version 5 host (DAW-G2 outputs)");
    r.v.header()->version = kVersion; CHECK (kVersion == 5 && hostView.matches(), "version 5 accepted");
}

// ---- DAW-E7c2 plugin parameter changes ------------------------------------------------------------------------------------
// Reference lane: a linear 0 -> 1 ramp over 4096 samples from sample 1000, sampled on the 32-sample content grid (spec 8.1).
static float laneVal (int64_t s) { return (float) std::clamp ((double) (s - 1000) / 4096.0, 0.0, 1.0); }
static int64_t cellOf (int64_t s) { return s - (((s % kParamGrid) + kParamGrid) % kParamGrid); }
static float qVal (int64_t s) { return laneVal (cellOf (s)); }
// What the engine sends for one lane and one segment [s0, s0 + n): offset 0, then each grid start where the value changes.
static int laneChanges (int64_t s0, int n, uint32_t id, ParamEvt* out)
{
    int c = 0;
    float last = laneVal (cellOf (s0));
    out[c++] = { id, 0u, last };
    for (int64_t g = cellOf (s0) + kParamGrid; g < s0 + n; g += kParamGrid)
        if (const float v = laneVal (g); v != last) { last = v; out[c++] = { id, (uint32_t) (g - s0), v }; }
    return c;
}

// Host that applies parameter `id` per sample from its offset on (a stub plugin applying parameters exactly) as a gain, and
// records what each block carried.
struct ParamHost
{
    HandoffServer server;
    uint32_t id = 7;
    float cur = 1.0f;
    int blocks = 0, maxCount = 0, lastCount = 0;
    ParamEvt last[1024] {};
    explicit ParamHost (const RegionView& v) : server (v) {}
    void run()
    {
        server.pump ([this] (float* const* io, int nch, int n, const MidiEvt*, int, const ParamEvt* pe, int pc)
        {
            ++blocks; lastCount = pc; if (pc > maxCount) maxCount = pc;
            for (int k = 0; k < pc && k < 1024; ++k) last[k] = pe[k];
            int k = 0;
            for (int i = 0; i < n; ++i)
            {
                for (; k < pc && pe[k].offset == (uint32_t) i; ++k) if (pe[k].id == id) cur = pe[k].value;
                for (int c = 0; c < nch; ++c) io[c][i] *= cur;
            }
        });
    }
    static void post (void* ctx) { static_cast<ParamHost*> (ctx)->run(); }
};

static void testParamsLiveEqualsLockstep()
{
    std::printf ("parameter ramp through PluginInsert: live (2 blocks late) = lockstep = q(content sample) exactly, any segment sizes, no allocation\n");
    const int segs[] = { 100, 37, 256, 64, 3, 200, 511, 17 };
    constexpr int64_t kLen = 9000;
    std::vector<float> live ((size_t) kLen, 0.0f), lock ((size_t) kLen, 0.0f);
    for (int mode = 0; mode < 2; ++mode)
    {
        Region r (2, kFrames, 1);
        ParamHost host (r.v);
        HandoffClient cl; cl.prepare (2, kFrames, false); cl.attach (&r.v, &ParamHost::post, &host);
        PluginInsert ins;
        if (mode == 0) ins.prepare (&cl, 2, kFrames); else ins.prepareLockstep (&cl, 2, kFrames);
        Blk b;
        ParamEvt ev[mmph::kMaxBlock / kParamGrid + 2];
        int64_t t = 0;
        gAllocs = 0; gRtGuard = true;
        for (int si = 0; t < kLen; ++si)
        {
            const int n = (int) std::min<int64_t> (segs[si % 8], kLen - t);
            for (int c = 0; c < 2; ++c) for (int i = 0; i < n; ++i) b.ch[c][(size_t) i] = 1.0f;
            const int pc = laneChanges (t, n, 7, ev);
            ins.process (b.p, n, nullptr, ev, pc);
            for (int i = 0; i < n; ++i) (mode == 0 ? live : lock)[(size_t) (t + i)] = b.ch[0][(size_t) i];
            t += n;
        }
        gRtGuard = false;
        CHECK (gAllocs.load() == 0, mode == 0 ? "live: no allocation" : "lockstep: no allocation");
        CHECK (cl.counters.paramDropped.load() == 0 && host.server.paramsRejected == 0, "nothing dropped or rejected");
        CHECK (host.maxCount <= (int) r.v.lay.maxParams, "every block within maxParams");
    }
    int badLock = 0, badLive = 0;
    for (int64_t s = 0; s < kLen; ++s) if (lock[(size_t) s] != qVal (s)) ++badLock;
    for (int64_t s = 6 * kFrames; s < kLen; ++s) if (live[(size_t) s] != lock[(size_t) (s - 2 * kFrames)]) ++badLive;
    CHECK (badLock == 0, "lockstep: every sample = q(s) exactly");
    CHECK (badLive == 0, "live: every sample = lockstep 2 x blockFrames earlier, exactly");
    CHECK (lock[999] == 0.0f && lock[(size_t) kLen - 1] == 1.0f && lock[3000] > 0.0f && lock[3000] < 1.0f, "the ramp is really there");
}

static void testParamsDedupeCarryCap()
{
    std::printf ("parameter changes: dedupe, carry into the next block, stale ids forgotten, in-place replace, cap exactly filled, 17th id dropped\n");
    Region r (2, kFrames, 1);
    ParamHost host (r.v);
    HandoffClient cl; cl.prepare (2, kFrames, false); cl.attach (&r.v, &ParamHost::post, &host);
    PluginInsert ins; ins.prepare (&cl, 2, kFrames);
    Blk b;
    auto feed = [&] (int n, std::vector<ParamEvt> ev) { ins.process (b.p, n, nullptr, ev.data(), (int) ev.size()); };
    auto got = [&] () { return std::vector<ParamEvt> (host.last, host.last + host.lastCount); };
    auto same = [] (const std::vector<ParamEvt>& a, std::vector<ParamEvt> e)
    {
        if (a.size() != e.size()) return false;
        for (size_t i = 0; i < a.size(); ++i) if (a[i].id != e[i].id || a[i].offset != e[i].offset || a[i].value != e[i].value) return false;
        return true;
    };
    // block 0: three segments; the re-statement at segment start is dropped, the change lands at 100 + 50
    feed (100, { { 1, 0, 0.5f } });
    feed (100, { { 1, 0, 0.5f }, { 1, 50, 0.6f } });
    feed (56, { { 1, 0, 0.6f } });
    CHECK (host.blocks == 1 && same (got(), { { 1, 0, 0.5f }, { 1, 150, 0.6f } }), "block 0: re-statements deduped, offsets moved into the block");
    // block 1: id 1 not sent by the engine, id 2 new: id 1 still carried once at offset 0
    feed (256, { { 2, 0, 0.1f } });
    CHECK (same (got(), { { 1, 0, 0.6f }, { 2, 0, 0.1f } }), "block 1: id 1 carried at offset 0");
    // block 2: id 1 forgotten (the engine stopped sending it); id 2 replaced in place at offset 0
    feed (256, { { 2, 0, 0.2f } });
    CHECK (same (got(), { { 2, 0, 0.2f } }), "block 2: stale id forgotten, carried value replaced in place (one entry)");
    // block 3: 16 new ids at offset 0, but id 2 (carried from block 2) still holds one of the 16 places for this block: the
    // 16th new id is dropped once and counted (it plays from the next block)
    std::vector<ParamEvt> all;
    for (uint32_t id = 10; id < 26; ++id) all.push_back ({ id, 0, 0.0f });
    feed (256, all);
    CHECK (host.lastCount == 16 && cl.counters.paramDropped.load() == 1, "block 3: carried id 2 + 15 new ids, one dropped and counted");
    // block 4: id 2 (not sent in block 3) forgotten; 15 ids carried at offset 0 + id 25 at offset 0 (re-statements deduped) +
    // 8 grid changes each (grid not aligned with the block) = 16 x 9 = 144 = maxParams, none dropped
    all.clear();
    for (uint32_t id = 10; id < 26; ++id) all.push_back ({ id, 0, 0.0f });
    for (int k = 0; k < 8; ++k)
        for (uint32_t id = 10; id < 26; ++id) all.push_back ({ id, (uint32_t) (5 + 32 * k), 0.1f * (float) (k + 1) });
    const uint64_t dropped0 = cl.counters.paramDropped.load();
    feed (256, all);
    CHECK (host.lastCount == (int) r.v.lay.maxParams, "cap block: exactly maxParams entries delivered");
    CHECK (cl.counters.paramDropped.load() == dropped0, "cap block: nothing dropped");
    // block 5: a 17th id while 16 are tracked is dropped and counted
    std::vector<ParamEvt> more = all;
    more.push_back ({ 99, 255, 0.5f });
    feed (256, more);
    CHECK (cl.counters.paramDropped.load() == dropped0 + 1, "17th id in one block dropped and counted");
}

static void testParamsHostileEntries()
{
    std::printf ("host side: parameter entries copied once and validated (offset, order, value, count)\n");
    Region r (2, kFrames, 1);
    HandoffServer srv (r.v);
    HandoffClient cl; cl.prepare (2, kFrames, false); cl.attach (&r.v, nullptr, nullptr);
    std::vector<ParamEvt> seen;
    auto proc = [&] (float* const*, int, int, const MidiEvt*, int, const ParamEvt* pe, int pc) { seen.assign (pe, pe + pc); };
    Blk b;
    const float nan = std::numeric_limits<float>::quiet_NaN();
    const ParamEvt ev[] = { { 1, 10, 0.5f }, { 2, 5, 0.5f }, { 3, 20, nan }, { 4, 30, 1.5f }, { 5, 40, 0.25f } };
    fill (b, 0, kFrames); cl.process (b.p, kFrames, nullptr, 0, nullptr, ev, 5);
    srv.pump (proc);
    CHECK (seen.size() == 2 && seen[0].id == 1 && seen[1].id == 5, "backwards offset, NaN and out-of-range values skipped");
    CHECK (srv.paramsRejected == 3, "3 entries rejected and counted");
    fill (b, 1, kFrames); cl.process (b.p, kFrames, nullptr, 0, nullptr, ev, 1);
    RegionView::stampOf (r.v.toHost (1))->paramCount = 0xFFFFFFFFu; // a corrupted count
    srv.pump (proc);
    CHECK (seen.size() <= r.v.lay.maxParams, "count clamped to maxParams");
    CHECK (srv.paramsRejected >= 3 + (0xFFFFFFFFull - r.v.lay.maxParams), "the excess counted as rejected");
}

// DAW-E4a state mailbox, synchronous: post() runs the host's serve() at once (plain heap memory, no OS).
struct StateRig
{
    std::vector<uint8_t> mem = std::vector<uint8_t> (stateMailboxBytes() + 64);
    uint8_t* base;
    StateServer server;
    StateClient client;
    std::vector<uint8_t> pluginState;   // what the "plugin" holds
    int mode = 0;                       // 0 honest, 1 wrong seq, 2 repBytes over window, 3 total over cap, 4 no reply (timeout), 5 unknown status
    bool replied = false;
    StateRig() : base (reinterpret_cast<uint8_t*> ((reinterpret_cast<uintptr_t> (mem.data()) + 63) & ~(uintptr_t) 63)), server (base, 9)
    {
        stateMailboxInit (base, 9);
        client.attach (base, &post, &wait, this);
    }
    static void post (void* p)
    {
        auto* r = static_cast<StateRig*> (p);
        r->replied = false;
        if (r->mode == 4) return;
        r->replied = r->server.serve (
            [r] (std::vector<uint8_t>& out) { out = r->pluginState; return (uint32_t) kStOk; },
            [r] (const uint8_t* d, size_t n) { if (n < 4 || std::memcmp (d, "STAT", 4) != 0) return false; r->pluginState.assign (d, d + n); return true; });
        auto* h = reinterpret_cast<StateHeader*> (r->base);
        if (r->mode == 1) h->repSeq.store (h->repSeq.load() + 1);
        if (r->mode == 2) h->repBytes = kStateWindow + 1;
        if (r->mode == 3 && h->op == kOpGetBegin) h->repTotal = kStateCap + 1;
        if (r->mode == 5) h->status = 9;
    }
    static int wait (void* p, uint32_t) { return static_cast<StateRig*> (p)->replied ? 0 : 1; }
};

static void testStateMailbox()
{
    std::printf ("state mailbox: chunked set/get round trip (3.5 MiB), refusals, hostile host replies are faults\n");
    {
        StateRig r;
        std::vector<uint8_t> s (3u * 1024u * 1024u + 512u * 1024u);
        for (size_t i = 0; i < s.size(); ++i) s[i] = (uint8_t) (i * 131u + 7u);
        std::memcpy (s.data(), "STAT", 4);
        CHECK (r.client.set (s.data(), (uint32_t) s.size()) == StateResult::Ok, "multi-chunk set accepted");
        CHECK (r.pluginState == s, "plugin received the exact bytes");
        std::vector<uint8_t> got;
        CHECK (r.client.get ([&] (uint32_t n) { got.resize (n); return got.data(); }) == StateResult::Ok && got == s, "multi-chunk get byte-identical");
        const uint8_t junk[8] = { 1, 2, 3, 4, 5, 6, 7, 8 };
        CHECK (r.client.set (junk, 8) == StateResult::Refused, "unreadable state refused by the host");
        CHECK (r.pluginState == s, "refused state not applied");
        CHECK (r.client.set (junk, kStateCap + 1) == StateResult::TooLarge, "over the cap refused before sending");
        CHECK (! r.client.isClosed(), "refusals keep the channel open");
        r.pluginState.assign (0, 0);
        CHECK (r.client.get ([&] (uint32_t n) { got.resize (n); return got.data(); }) == StateResult::Ok && got.empty(), "empty state");
        // host side: a set larger than the cap is refused (as TooLarge) before it allocates
        auto* h = reinterpret_cast<StateHeader*> (r.base);
        h->op = kOpSetBegin; h->reqTotal = kStateCap + 1; h->reqSeq.store (h->reqSeq.load() + 1);
        StateRig::post (&r); // re-serve the raw request
        CHECK (h->status == kStTooLarge || h->status == kStRefused, "host refuses a total over the cap");
    }
    for (int mode : { 1, 2, 3, 5 })
    {
        StateRig r; r.pluginState.assign (100, 1); r.mode = mode;
        std::vector<uint8_t> got;
        const StateResult res = r.client.get ([&] (uint32_t n) { got.resize (n); return got.data(); });
        std::printf ("  hostile mode %d: %s\n", mode, stateResultName (res));
        CHECK (res == StateResult::Fault && r.client.isClosed() && r.client.faults == 1, "hostile reply = protocol fault, channel closed");
    }
    {
        StateRig r; r.mode = 4;
        const uint8_t s[4] = { 'S', 'T', 'A', 'T' };
        CHECK (r.client.set (s, 4) == StateResult::Timeout && r.client.isClosed(), "no reply = timeout, channel closed");
        r.mode = 0;
        CHECK (r.client.set (s, 4) == StateResult::Closed, "closed channel refuses later requests (no stale reply confusion)");
    }
    {
        StateRig r; reinterpret_cast<StateHeader*> (r.base)->generation = 8; // a mailbox of another generation
        const uint8_t s[4] = { 'S', 'T', 'A', 'T' };
        CHECK (r.client.set (s, 4) == StateResult::Timeout, "host ignores a mailbox of another generation (no reply)");
    }
}

int main()
{
    testStateMailbox();
    testLayoutValidation();
    testStubGainRealtime();
    testLateBlockBypass();
    testCrashAndRestart();
    testSanitise();
    testOddBlockAndNoAlloc();
    testInstrumentAndMidiCap();
    testLockstep();
    testParamsLiveEqualsLockstep();
    testParamsDedupeCarryCap();
    testParamsHostileEntries();
    testThreadedHost();
    std::printf (gFailed ? "FAILED: %d check(s)\n" : "ALL PASSED\n", gFailed);
    return gFailed ? 1 : 0;
}
