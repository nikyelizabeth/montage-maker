// R12a-G3-CLAP-native checkpoint 2: the real mm-plugin-host.exe hosting the test-only CLAP fixture
// (test/clap_stub.cpp, class com.montagemirage.test.clapgain: gain 0.5, 12-byte state "MMCS"+gain+counter, latency 64)
// through HostedSlot (src/PluginHostSupervisor.h). Win32, no JUCE, no audio device.
//   mm-clap-host-test.exe <MirageStubClapGAIN.clap> [<MirageStubGain.vst3> <MirageStubClapPCRASH.clap>]   exit 0 = all passed
// Covers: CLAP unit loads (trusted containment and RH-2 LPAC sandbox), output = 0.5 x input bit-exact (offline lockstep),
// latency 64 reported for PDC, state round trip byte-exact incl. a changed gain, a refused state keeps the host running,
// host killed mid-run -> slot bypassed, crash counted, restart with the last good state re-applied; parameter id 7 changes
// at block offsets, CLAP-dialect note events and MIDI-dialect CLAP_EVENT_MIDI at exact sample positions; the CLAP gui
// extension (fixed-size embedded child window) through the editor protocol.
// With the VST3 stub gain and the PCRASH variant: shared / grouped / individual group hosts mixing CLAP and VST3 under a
// paced real-time "callback", and a CLAP crashing in process inside a group is the only one blamed.
#include "../src/PluginHostSupervisor.h"
#include "../src/ClapUid.h"
#include <timeapi.h>

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <memory>
#include <string>
#include <thread>
#include <vector>

static int gFailed = 0;
#define CHECK(cond, msg) do { if (! (cond)) { std::printf ("  FAIL: %s (%s:%d)\n", msg, __FILE__, __LINE__); ++gFailed; } } while (0)

using namespace mmph;

constexpr uint32_t kFrames = 256;
constexpr uint32_t kRate = 48000;

static std::wstring exeDir()
{
    wchar_t b[MAX_PATH]; DWORD n = GetModuleFileNameW (nullptr, b, MAX_PATH);
    std::wstring p (b, n);
    return p.substr (0, p.find_last_of (L'\\'));
}

static float sig (uint64_t b, int c, uint32_t i) { return 0.25f * std::sin (0.011f * (float) (b * kFrames + i) + (float) c); }
struct Blk { std::vector<float> ch[2]; float* p[2]; Blk() { for (int c = 0; c < 2; ++c) { ch[c].assign (kFrames, 0.0f); p[c] = ch[c].data(); } } };
static void fill (Blk& b, uint64_t k) { for (int c = 0; c < 2; ++c) for (uint32_t i = 0; i < kFrames; ++i) b.ch[c][i] = sig (k, c, i); }
static bool eq (const Blk& b, uint64_t k, float g) { for (int c = 0; c < 2; ++c) for (uint32_t i = 0; i < kFrames; ++i) if (std::fabs (b.ch[c][i] - g * sig (k, c, i)) > 1e-7f) return false; return true; }

static HostLaunch launchFor (const std::wstring& plugin, bool sandboxed, const std::wstring& hostExe, const std::wstring& uid = L"-")
{
    HostLaunch l; l.hostExe = hostExe; l.pluginPath = plugin; l.uid = uid; l.sandboxed = sandboxed; l.containerName = L"MontageMirage.ClapHostTest"; l.memoryLimitMb = 1024;
    return l;
}
static HostConfig cfg() { HostConfig c; c.channels = 2; c.blockFrames = kFrames; c.rate = kRate; return c; }

static bool lockstepGain (HostedSlot& slot, float g, int blocks)
{
    Blk b;
    for (int k = 0; k < blocks; ++k)
    {
        fill (b, (uint64_t) k);
        if (! slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000)) return false;
        if (! eq (b, (uint64_t) k, g)) return false;
    }
    return true;
}

static std::wstring wide (const std::string& s) { return std::wstring (s.begin(), s.end()); }

static void testUnit (const std::wstring& plugin, bool sandboxed, const std::wstring& hostExe)
{
    std::printf ("CLAP unit, %s: load, gain, latency, state, crash + restart\n", sandboxed ? "sandboxed (LPAC)" : "trusted containment");
    // The scan record uid selects the class (CLAP- + SHA-256 of the plugin id).
    const std::wstring uid = wide (mmclap::clapUid ("com.montagemirage.test.clapgain"));
    {
        HostedSlot wrong; wrong.configure (cfg(), launchFor (plugin, sandboxed, hostExe, L"CLAP-00000000000000000000000000000000"));
        const HostState s = wrong.start (10000);
        std::printf ("  unknown uid: %s\n", hostStateName (s));
        CHECK (s == HostState::LoadFailed, "a uid the file does not have = load failed");
        wrong.stop();
    }
    HostedSlot slot;
    CHECK (slot.configure (cfg(), launchFor (plugin, sandboxed, hostExe, uid)), "configure");
    const HostState s = slot.start (10000);
    std::printf ("  start: %s %ls latency %u\n", hostStateName (s), slot.lastError.c_str(), (unsigned) slot.latency());
    CHECK (s == HostState::Ready, "CLAP host ready");
    if (s != HostState::Ready) { slot.stop(); return; }
    CHECK (slot.latency() == 64, "CLAP latency extension (64 samples) reported for PDC");
    CHECK (lockstepGain (slot, 0.5f, 100), "100 offline blocks = 0.5 x input bit-exact");

    std::vector<uint8_t> a, c;
    StateResult r = slot.getState ([&] (uint32_t n) { a.resize (n); return a.data(); });
    std::printf ("  get state: %s, %zu bytes\n", stateResultName (r), a.size());
    CHECK (r == StateResult::Ok && a.size() == 12 && std::memcmp (a.data(), "MMCS", 4) == 0, "CLAP state = the plugin's own 12 bytes");
    std::vector<uint8_t> b = a;
    const float quarter = 0.25f; std::memcpy (b.data() + 4, &quarter, 4);
    const uint32_t counter = 0xC1A9u; std::memcpy (b.data() + 8, &counter, 4);
    r = slot.setState (b.data(), (uint32_t) b.size());
    std::printf ("  set gain 0.25: %s\n", stateResultName (r));
    CHECK (r == StateResult::Ok, "state applied");
    CHECK (lockstepGain (slot, 0.25f, 30), "after setState the plugin runs at gain 0.25 (bit-exact)");
    r = slot.getState ([&] (uint32_t n) { c.resize (n); return c.data(); });
    CHECK (r == StateResult::Ok && c == b, "read-back byte-identical to the state that was set");
    std::vector<uint8_t> junk (64, 0x5A);
    r = slot.setState (junk.data(), (uint32_t) junk.size());
    std::printf ("  foreign bytes: %s\n", stateResultName (r));
    CHECK (r == StateResult::Refused, "bytes the plugin rejects are refused");
    CHECK (slot.poll (2000, false) == HostState::Ready && lockstepGain (slot, 0.25f, 10), "host alive, gain unchanged");

    // Crash isolation: the host process dies; the slot is bypassed, the crash counted, a new host gets the last good state.
    int applied = 0;
    slot.onReady = [&] (HostedSlot& h) { if (h.setState (b.data(), (uint32_t) b.size()) == StateResult::Ok) ++applied; };
    const DWORD oldPid = slot.pid();
    HANDLE oldProc = OpenProcess (SYNCHRONIZE, FALSE, oldPid);
    slot.kill();
    // kill is asynchronous: wait for the old host to be really gone (bounded) so poll cannot see it still alive under load.
    if (oldProc) { WaitForSingleObject (oldProc, 5000); CloseHandle (oldProc); }
    Sleep (100);
    const HostState after = slot.poll (5000, true);
    std::printf ("  after kill: %s, crashes %u, restarts %u, state re-applied %d\n", hostStateName (after), slot.crashes, slot.restarts, applied);
    CHECK (slot.crashes == 1 && after == HostState::Ready && slot.pid() != oldPid, "crash detected, new host process");
    CHECK (applied == 1, "last good state re-applied on restart");
    slot.client.forceBypass.store (false);
    CHECK (lockstepGain (slot, 0.25f, 20), "restarted CLAP host runs with the restored state");
    slot.stop();
}

// ---- group modes next to the VST3 stub gain, paced real time ----------------------------------------------------------------
static std::wstring gainUid() { return wide (mmclap::clapUid ("com.montagemirage.test.clapgain")); }
static std::wstring hostExe() { return exeDir() + L"\\mm-plugin-host.exe"; }

// A paced "audio callback": one block per ~5 ms; counts blocks that are exactly `gain` x the previous block (wet) or 1 x (dry).
struct Pacer
{
    HostedSlot& slot;
    float gain;
    std::atomic<bool> stop { false };
    std::atomic<uint64_t> k { 0 }, wet { 0 }, dry { 0 }, fade { 0 };
    std::thread t;
    Pacer (HostedSlot& s, float g) : slot (s), gain (g) { t = std::thread ([this] { run(); }); }
    ~Pacer() { halt(); }
    void run()
    {
        Blk b;
        while (! stop)
        {
            const uint64_t i = k.load(); fill (b, i); slot.client.process (b.p, (int) kFrames);
            if (i > 0) { if (eq (b, i - 1, gain)) ++wet; else if (eq (b, i - 1, 1.0f)) ++dry; else ++fade; }
            k = i + 1; Sleep (5);
        }
    }
    void halt() { stop = true; if (t.joinable()) t.join(); }
    void zero() { wet = 0; dry = 0; fade = 0; }
    bool mostlyWet() const { const uint64_t n = wet + dry + fade; return n > 20 && wet * 10 >= n * 8; }
};

// `uid` "-" = the VST3 (first class); a CLAP slot names its class.
static bool startIn (HostedSlot& s, const std::wstring& plugin, const std::wstring& uid, std::shared_ptr<HostProcess> g)
{
    if (! s.configure (cfg(), launchFor (plugin, false, hostExe(), uid))) return false;
    if (g) s.joinGroup (std::move (g));
    const HostState st = s.start();
    if (st != HostState::Ready) std::printf ("  start: %s %ls\n", hostStateName (st), s.lastError.c_str());
    return st == HostState::Ready;
}

static void pollAll (std::initializer_list<HostedSlot*> slots, int ms)
{
    const int64_t until = nowMs() + ms;
    while (nowMs() < until) { for (auto* s : slots) s->poll (2000, true); Sleep (20); }
}

static void testModes (const std::wstring& clap, const std::wstring& vst3)
{
    std::printf ("modes: shared (CLAP, VST3, CLAP in 1 process), grouped (CLAP + VST3), individual, paced real time, unload\n");
    const std::wstring u = gainUid();
    auto g1 = std::make_shared<HostProcess> (launchFor (clap, false, hostExe(), u));
    auto g2 = std::make_shared<HostProcess> (launchFor (clap, false, hostExe(), u));
    HostedSlot a, b, c, f, h, d, e;
    CHECK (startIn (a, clap, u, g1) && startIn (b, vst3, L"-", g1) && startIn (c, clap, u, g1), "shared: CLAP, VST3, CLAP loaded into one group host");
    CHECK (a.pid() != 0 && a.pid() == b.pid() && b.pid() == c.pid() && g1->memberCount() == 3, "shared: one process");
    CHECK (startIn (f, clap, u, g2) && startIn (h, vst3, L"-", g2), "grouped: CLAP + VST3 group loaded");
    CHECK (f.pid() == h.pid() && f.pid() != a.pid(), "grouped: one process per group");
    CHECK (startIn (d, clap, u, nullptr) && startIn (e, vst3, L"-", nullptr), "individual: CLAP and VST3 alone");
    CHECK (d.pid() != e.pid() && d.pid() != a.pid() && d.pid() != f.pid(), "individual: one process per plugin");
    std::printf ("  pids: shared %lu/%lu/%lu grouped %lu/%lu individual %lu %lu\n", a.pid(), b.pid(), c.pid(), f.pid(), h.pid(), d.pid(), e.pid());
    {
        Pacer pa (a, 0.5f), pb (b, 0.5f), pc (c, 0.5f), pf (f, 0.5f), ph (h, 0.5f), pd (d, 0.5f), pe (e, 0.5f);
        Sleep (1200);
        std::printf ("  paced wet blocks: a %llu/%llu b %llu c %llu f %llu h %llu d %llu e %llu\n", (unsigned long long) pa.wet.load(), (unsigned long long) pa.k.load(),
            (unsigned long long) pb.wet.load(), (unsigned long long) pc.wet.load(), (unsigned long long) pf.wet.load(), (unsigned long long) ph.wet.load(),
            (unsigned long long) pd.wet.load(), (unsigned long long) pe.wet.load());
        CHECK (pa.mostlyWet() && pb.mostlyWet() && pc.mostlyWet(), "shared: each plugin's audio = 0.5 x previous block (>= 80 %)");
        CHECK (pf.mostlyWet() && ph.mostlyWet(), "grouped: CLAP and VST3 routed correctly");
        CHECK (pd.mostlyWet() && pe.mostlyWet(), "individual: routed correctly");
        const DWORD pid = a.pid();
        c.stop();
        pa.zero(); pb.zero();
        Sleep (600);
        CHECK (g1->memberCount() == 2 && a.pid() == pid && a.poll (2000, false) == HostState::Ready, "unload CLAP member: process and other members stay");
        CHECK (pa.mostlyWet() && pb.mostlyWet(), "unload: the other CLAP and the VST3 keep processing");
        pa.halt(); pb.halt(); pc.halt(); pf.halt(); ph.halt(); pd.halt(); pe.halt();
    }
    HANDLE ph = OpenProcess (SYNCHRONIZE, FALSE, a.pid());
    a.stop(); b.stop();
    CHECK (ph != nullptr && WaitForSingleObject (ph, 3000) == WAIT_OBJECT_0 && g1->pid() == 0, "last member left: the group process ended");
    if (ph) CloseHandle (ph);
    f.stop(); h.stop(); d.stop(); e.stop();
}

// Group A = VST3 gain, CLAP gain (state 0.25), CLAP PCRASH; group B = CLAP gain; individual CLAP gain. The PCRASH unit
// writes through null in process after 0.5 s: only it is blamed; its mates restart (state restored), others never notice.
static void testCrashInGroup (const std::wstring& clap, const std::wstring& vst3, const std::wstring& pcrash)
{
    std::printf ("CLAP crash in a group: group A = VST3 gain, CLAP gain (0.25), CLAP crashing in process; group B = CLAP gain; individual CLAP gain\n");
    const std::wstring u = gainUid();
    auto gA = std::make_shared<HostProcess> (launchFor (clap, false, hostExe(), u));
    auto gB = std::make_shared<HostProcess> (launchFor (clap, false, hostExe(), u));
    HostedSlot a, b, x, c, d;
    CHECK (startIn (a, vst3, L"-", gA) && startIn (b, clap, u, gA) && startIn (x, pcrash, u, gA), "group A loaded (VST3 gain, CLAP gain, CLAP crash)");
    CHECK (startIn (c, clap, u, gB) && startIn (d, clap, u, nullptr), "group B + individual loaded");
    CHECK (a.pid() == b.pid() && a.pid() == x.pid() && a.pid() != c.pid() && c.pid() != d.pid(), "processes as configured");
    std::vector<uint8_t> st;
    CHECK (b.getState ([&] (uint32_t n) { st.resize (n); return st.data(); }) == StateResult::Ok && st.size() == 12, "CLAP state read");
    if (st.size() == 12) { const float q = 0.25f; std::memcpy (st.data() + 4, &q, 4); }
    CHECK (b.setState (st.data(), (uint32_t) st.size()) == StateResult::Ok, "CLAP state 0.25 applied");
    int restored = 0;
    b.onReady = [&] (HostedSlot& s) { if (s.setState (st.data(), (uint32_t) st.size()) == StateResult::Ok) ++restored; };
    const DWORD pidA = a.pid(), pidC = c.pid(), pidD = d.pid();

    Pacer pa (a, 0.5f), pb (b, 0.25f), px (x, 0.5f), pc (c, 0.5f), pd (d, 0.5f);
    const int64_t until = nowMs() + 6000;
    while (nowMs() < until && (x.crashes == 0 || a.collateral == 0 || b.collateral == 0)) pollAll ({ &a, &b, &x, &c, &d }, 40);
    std::printf ("  after the first crash: x crashes %u collateral %u grouped %d bypass %d | a crashes %u collateral %u | b crashes %u collateral %u restored %d | c %u/%u | d %u/%u\n",
        x.crashes, x.collateral, (int) x.inGroup(), (int) x.client.forceBypass.load(), a.crashes, a.collateral, b.crashes, b.collateral, restored,
        c.crashes, c.collateral, d.crashes, d.collateral);
    CHECK (x.crashes >= 1 && x.collateral == 0 && ! x.inGroup() && x.client.forceBypass.load(), "CLAP crash blamed only on the CLAP unit: bypassed, restarted alone");
    CHECK (x.state == HostState::Ready && x.pid() != a.pid(), "blamed CLAP runs in its own process now");
    CHECK (a.crashes == 0 && a.collateral == 1 && ! a.client.forceBypass.load() && a.inGroup(), "VST3 group mate: restarted, not bypassed, no crash counted");
    CHECK (b.crashes == 0 && b.collateral == 1 && ! b.client.forceBypass.load() && restored == 1, "CLAP group mate: restarted with its state restored");
    CHECK (a.state == HostState::Ready && a.pid() == b.pid() && a.pid() != pidA, "group mates share a fresh group process");
    CHECK (c.crashes == 0 && c.collateral == 0 && c.pid() == pidC, "group B untouched");
    CHECK (d.crashes == 0 && d.collateral == 0 && d.pid() == pidD, "individual CLAP untouched");
    pa.zero(); pb.zero(); pc.zero(); pd.zero();
    pollAll ({ &a, &b, &x, &c, &d }, 1500);
    std::printf ("  recovered: a wet %llu/%llu b wet %llu c wet %llu d wet %llu; x crashes %u; a/b collateral %u/%u\n",
        (unsigned long long) pa.wet.load(), (unsigned long long) (pa.wet + pa.dry + pa.fade), (unsigned long long) pb.wet.load(),
        (unsigned long long) pc.wet.load(), (unsigned long long) pd.wet.load(), x.crashes, a.collateral, b.collateral);
    CHECK (pa.mostlyWet() && pb.mostlyWet(), "group mates process again (VST3 0.5, CLAP at its restored 0.25)");
    CHECK (pc.mostlyWet() && pd.mostlyWet(), "group B and the individual CLAP kept processing");
    CHECK (a.collateral == 1 && b.collateral == 1, "later crashes of the isolated CLAP no longer touch its old group");
    pa.halt(); pb.halt(); px.halt(); pc.halt(); pd.halt();
    a.stop(); b.stop(); x.stop(); c.stop(); d.stop();
}

// ---- events: parameter id 7 at block offsets, CLAP-dialect notes, MIDI-dialect CLAP_EVENT_MIDI ------------------------------
// Output of block k with the gain changing to g1 at o1 and to g2 at o2 (o1 < o2).
static bool gainSteps (const Blk& b, uint64_t k, float g0, uint32_t o1, float g1, uint32_t o2, float g2)
{
    for (int c = 0; c < 2; ++c)
        for (uint32_t i = 0; i < kFrames; ++i)
        {
            const float g = i < o1 ? g0 : i < o2 ? g1 : g2;
            if (std::fabs (b.ch[c][i] - g * sig (k, c, i)) > 1e-7f) { std::printf ("  sample %u ch %d: %.8f want %.8f\n", i, c, b.ch[c][i], g * sig (k, c, i)); return false; }
        }
    return true;
}
static MidiEvt noteEv (uint32_t offset, bool on) { MidiEvt e {}; e.offset = offset; e.data[0] = on ? 0x90 : 0x80; e.data[1] = 60; e.data[2] = on ? 100 : 0; e.data[3] = 3; return e; }
static void zero (Blk& b) { for (int c = 0; c < 2; ++c) std::fill (b.ch[c].begin(), b.ch[c].end(), 0.0f); }
// `held(i)` decides the expected level at sample i.
template <typename Held> static bool levelEq (const Blk& b, float level, Held&& held)
{
    for (int c = 0; c < 2; ++c) for (uint32_t i = 0; i < kFrames; ++i) if (b.ch[c][i] != (held (i) ? level : 0.0f)) return false;
    return true;
}

static void testParams (const std::wstring& clap)
{
    std::printf ("events: parameter id 7 'gain' changes at sample offsets (block split path)\n");
    HostedSlot slot;
    slot.configure (cfg(), launchFor (clap, false, hostExe(), gainUid()));
    CHECK (slot.start (10000) == HostState::Ready, "host ready");
    if (slot.state != HostState::Ready) { slot.stop(); return; }
    auto step = [&] (Blk& b, uint64_t k, const ParamEvt* pe, int n) { fill (b, k); return slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000, nullptr, 0, pe, n); };
    Blk b;
    bool ok = step (b, 0, nullptr, 0) && gainSteps (b, 0, 0.5f, kFrames, 0.5f, kFrames, 0.5f);
    const ParamEvt two[2] = { { 7, 64, 0.25f }, { 7, 200, 1.0f } };
    const bool split = step (b, 1, two, 2) && gainSteps (b, 1, 0.5f, 64, 0.25f, 200, 1.0f);
    std::printf ("  block with 0.25 @64 and 1.0 @200: %s\n", split ? "exact" : "WRONG");
    ok = ok && split;
    ok = ok && step (b, 2, nullptr, 0) && gainSteps (b, 2, 1.0f, kFrames, 1.0f, kFrames, 1.0f);
    const ParamEvt first[1] = { { 7, 0, 0.125f } };
    ok = ok && step (b, 3, first, 1) && gainSteps (b, 3, 0.125f, kFrames, 0.125f, kFrames, 0.125f);
    const ParamEvt last[1] = { { 7, kFrames - 1, 0.75f } };
    ok = ok && step (b, 4, last, 1) && gainSteps (b, 4, 0.125f, kFrames - 1, 0.75f, kFrames, 0.75f);
    CHECK (ok, "gain changes land exactly at their sample offsets (0, 64, 200, 255) and persist");
    const ParamEvt unknown[1] = { { 99, 10, 0.0f } };
    CHECK (step (b, 5, unknown, 1) && gainSteps (b, 5, 0.75f, kFrames, 0.75f, kFrames, 0.75f), "an unknown parameter id changes nothing");
    std::vector<uint8_t> st;
    CHECK (slot.getState ([&] (uint32_t n) { st.resize (n); return st.data(); }) == StateResult::Ok && st.size() == 12, "state read after automation");
    float g = 0; if (st.size() == 12) std::memcpy (&g, st.data() + 4, 4);
    CHECK (g == 0.75f, "the plugin's own state holds the automated value");
    slot.stop();
}

static void testNotes (const std::wstring& clap, const char* id, float level, const char* what)
{
    std::printf ("events: %s\n", what);
    HostConfig c = cfg(); c.instrument = true; c.maxMidi = 8;
    HostedSlot slot;
    slot.configure (c, launchFor (clap, false, hostExe(), wide (mmclap::clapUid (id))));
    const HostState s = slot.start (10000);
    std::printf ("  start: %s %ls\n", hostStateName (s), slot.lastError.c_str());
    CHECK (s == HostState::Ready, "instrument host ready");
    if (s != HostState::Ready) { slot.stop(); return; }
    auto step = [&] (Blk& b, const MidiEvt* ev, int n) { zero (b); return slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000, ev, n); };
    Blk b;
    const MidiEvt on = noteEv (100, true), off = noteEv (50, false);
    bool ok = step (b, &on, 1) && levelEq (b, level, [] (uint32_t i) { return i >= 100; });
    ok = ok && step (b, nullptr, 0) && levelEq (b, level, [] (uint32_t) { return true; });
    ok = ok && step (b, &off, 1) && levelEq (b, level, [] (uint32_t i) { return i < 50; });
    ok = ok && step (b, nullptr, 0) && levelEq (b, level, [] (uint32_t) { return false; });
    CHECK (ok, "note on at 100 -> level from sample 100; note off at 50 -> silent from sample 50");
    const MidiEvt four[4] = { noteEv (10, true), noteEv (20, false), noteEv (30, true), noteEv (40, false) };
    CHECK (step (b, four, 4) && levelEq (b, level, [] (uint32_t i) { return (i >= 10 && i < 20) || (i >= 30 && i < 40); }), "four edges in one block at 10/20/30/40 exactly");
    slot.stop();
}

// ---- editor: the CLAP gui extension (embedded Win32 child, fixed 320x200) through the editor protocol -----------------------
struct HostWin { HWND h = nullptr; DWORD pid = 0; };
static BOOL CALLBACK findHostWin (HWND h, LPARAM p)
{
    auto* w = reinterpret_cast<HostWin*> (p);
    DWORD pid = 0; GetWindowThreadProcessId (h, &pid);
    if (pid != w->pid) return TRUE;
    wchar_t cls[64] = {}; GetClassNameW (h, cls, 64);
    if (GetWindowTextLengthW (h) == 0 && std::wstring (cls).find (L"JUCE") == std::wstring::npos) return TRUE;
    if ((GetWindowLongPtrW (h, GWL_STYLE) & WS_CAPTION) != WS_CAPTION) return TRUE; // JUCE's hidden message window has none
    wchar_t t[80] = {}; GetWindowTextW (h, t, 80);
    if (std::wstring (t) == L"JUCEWindow") return TRUE;
    w->h = h; return FALSE;
}
static HWND editorWindowOf (DWORD pid) { HostWin w; w.pid = pid; EnumWindows (findHostWin, (LPARAM) &w); return w.h; }
static BOOL CALLBACK findGuiChild (HWND h, LPARAM p)
{
    wchar_t cls[64] = {}; GetClassNameW (h, cls, 64);
    if (std::wstring (cls) == L"MirageStubClapGui") { *reinterpret_cast<HWND*> (p) = h; return FALSE; }
    return TRUE;
}
static HWND pluginChildOf (HWND top) { HWND c = nullptr; if (top) EnumChildWindows (top, findGuiChild, (LPARAM) &c); return c; }
static EditorDesired desired (uint32_t op, uint32_t mode, int32_t x, int32_t y, int32_t w, int32_t h, const wchar_t* title = L"")
{
    EditorDesired d; d.op = op; d.mode = mode; d.r = { x, y, w, h };
    for (const wchar_t* t = title; *t && d.titleLen < kEditorTitleMax; ++t) d.title[d.titleLen++] = (uint16_t) *t;
    return d;
}
static bool waitAck (HostedSlot& slot, uint32_t n, EditorClient::Report& r, int ms = 5000)
{
    const int64_t until = nowMs() + ms;
    while (nowMs() < until) { if (slot.editorRead (r) && r.ackSeq >= n) return true; Sleep (10); }
    return false;
}

static void testEditor (const std::wstring& clap)
{
    std::printf ("editor: CLAP gui extension (embedded Win32 child 320x200, not resizable): show, move, hide, close; processing exact\n");
    HostedSlot slot;
    slot.configure (cfg(), launchFor (clap, false, hostExe(), gainUid()));
    CHECK (slot.start (10000) == HostState::Ready, "host ready");
    if (slot.state != HostState::Ready) { slot.stop(); return; }
    std::atomic<bool> stop { false };
    std::atomic<uint64_t> good { 0 }, bad { 0 };
    std::thread proc ([&] {
        Blk b; uint64_t k = 0;
        while (! stop) { fill (b, k); if (slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000) && eq (b, k, 0.5f)) ++good; else ++bad; ++k; }
    });
    EditorClient::Report r;
    uint32_t n = slot.editorPublish (desired (kEdShow, kModeShown, 120, 140, 0, 0, L"Mirage Stub CLAP Gain"));
    const int64_t showT0 = nowMs();
    const bool shownAcked = n > 0 && waitAck (slot, n, r, 15000);
    if (! (shownAcked && r.ackStatus == kAckApplied && r.state == kEdStateShown))
        std::printf ("  diag: editor show not confirmed: n=%u acked=%d ackSeq=%u ackStatus=%d state=%d elapsedMs=%lld\n",
                     (unsigned) n, (int) shownAcked, (unsigned) r.ackSeq, (int) r.ackStatus, (int) r.state, (long long) (nowMs() - showT0));
    CHECK (shownAcked && r.ackStatus == kAckApplied && r.state == kEdStateShown, "host reports the editor shown");
    // Wait for the layout to settle (plugin child embedded, rect unchanged for 4 reads), not a fixed sleep:
    // under a full test:native load the host window grows after the plugin GUI is created (QA-1.6.17/18/19).
    {
        const int64_t until = nowMs() + 8000;
        int stable = 0; int32_t lx = -1, ly = -1, lw = -1, lh = -1;
        while (nowMs() < until && stable < 4)
        {
            slot.editorRead (r);
            const bool same = r.r.x == lx && r.r.y == ly && r.r.w == lw && r.r.h == lh;
            HWND ch = pluginChildOf (editorWindowOf (slot.pid()));
            stable = (same && ch != nullptr && IsWindowVisible (ch)) ? stable + 1 : 0;
            lx = r.r.x; ly = r.r.y; lw = r.r.w; lh = r.r.h;
            Sleep (50);
        }
    }
    std::printf ("  shown: rect %d,%d %dx%d flags %u\n", r.r.x, r.r.y, r.r.w, r.r.h, r.flags);
    const int32_t w0 = r.r.w, h0 = r.r.h;
    CHECK (r.r.x == 120 && r.r.y == 140 && r.r.w >= 320 && r.r.h >= 200, "editor at the given physical position, at least the plugin's size");
    CHECK ((r.flags & kEdFlagResizable) == 0, "fixed-size CLAP editor reported as not resizable");
    HWND h = editorWindowOf (slot.pid());
    HWND child = pluginChildOf (h);
    CHECK (h != nullptr && IsWindowVisible (h), "a visible editor window belongs to the host");
    CHECK (child != nullptr && IsWindowVisible (child), "the plugin's own child window is embedded in it and visible");
    if (child)
    {
        RECT cr {}; GetClientRect (child, &cr);
        std::printf ("  plugin child: %ldx%ld\n", cr.right - cr.left, cr.bottom - cr.top);
        CHECK (cr.right - cr.left == 320 && cr.bottom - cr.top == 200, "plugin child window 320x200 physical pixels");
    }
    if (h)
    {
        const LONG_PTR ex = GetWindowLongPtrW (h, GWL_EXSTYLE);
        CHECK ((ex & WS_EX_TOOLWINDOW) && ! (ex & WS_EX_APPWINDOW), "tool window: not in the taskbar or Alt-Tab");
        CHECK (GetForegroundWindow() != h, "shown without taking the focus");
    }
    n = slot.editorPublish (desired (kEdMove, kModeShown, 300, 200, 500, 300));
    CHECK (waitAck (slot, n, r), "move acknowledged");
    for (const int64_t until = nowMs() + 5000; nowMs() < until; Sleep (50)) { slot.editorRead (r); if (r.r.x == 300 && r.r.y == 200) break; }
    std::printf ("  moved: rect %d,%d %dx%d\n", r.r.x, r.r.y, r.r.w, r.r.h);
    // The "shown" report can predate the final frame height under load (216 then 239), so the held size is
    // checked against the real window: width unchanged, height = the actual window height, never the requested 500x300.
    RECT wr {}; if (h) GetWindowRect (h, &wr);
    CHECK (r.r.x == 300 && r.r.y == 200 && r.r.w == w0 && r.r.w != 500 && r.r.h != 300 && (! h || r.r.h == (int32_t) (wr.bottom - wr.top)), "moved; size held (plugin cannot resize)");
    (void) h0;
    n = slot.editorPublish (desired (kEdHide, kModeHidden, 300, 200, 0, 0));
    CHECK (waitAck (slot, n, r) && r.state == kEdStateHidden, "parked");
    CHECK (h == nullptr || ! IsWindowVisible (h), "parked: window hidden");
    n = slot.editorPublish (desired (kEdShow, kModeShown, 160, 160, 0, 0, L"Mirage Stub CLAP Gain"));
    CHECK (waitAck (slot, n, r) && r.state == kEdStateShown, "shown again");
    n = slot.editorPublish (desired (kEdClose, kModeClosed, 0, 0, 0, 0));
    CHECK (waitAck (slot, n, r) && r.state == kEdStateClosed && r.reason == kEdReasonCommand, "closed by command");
    Sleep (200);
    CHECK (editorWindowOf (slot.pid()) == nullptr && (child == nullptr || ! IsWindow (child)), "no editor window and no plugin child left (gui destroyed)");
    n = slot.editorPublish (desired (kEdShow, kModeShown, 180, 180, 0, 0));
    const bool acked = waitAck (slot, n, r);
    std::printf ("  reopen: acked %d status %u state %u reason %u\n", (int) acked, r.ackStatus, r.state, r.reason);
    CHECK (acked && r.state == kEdStateShown, "reopened (gui created again)");
    Sleep (200);
    CHECK (pluginChildOf (editorWindowOf (slot.pid())) != nullptr, "reopened editor embeds a new plugin child");
    CHECK (slot.editorCloseAndWait (2000), "close-and-wait confirmed by the host");
    stop = true; proc.join();
    std::printf ("  processing during editor work: %llu exact blocks, %llu wrong\n", (unsigned long long) good.load(), (unsigned long long) bad.load());
    CHECK (good.load() > 100 && bad.load() == 0, "CLAP output exact while the editor opened, moved, hid and closed");
    CHECK (slot.editorFaults == 0, "no editor protocol faults");
    slot.stop();
}

int wmain (int argc, wchar_t** argv)
{
    if (argc != 2 && argc != 4) { std::printf ("usage: mm-clap-host-test <MirageStubClapGAIN.clap> [<MirageStubGain.vst3> <MirageStubClapPCRASH.clap>]\n"); return 2; }
    const std::wstring plugin = argv[1];
    timeBeginPeriod (1);
    testUnit (plugin, false, exeDir() + L"\\mm-plugin-host.exe");
    testParams (plugin);
    testNotes (plugin, "com.montagemirage.test.clapnotes", 0.25f, "CLAP-dialect instrument: CLAP_EVENT_NOTE_ON/OFF at their offsets");
    testNotes (plugin, "com.montagemirage.test.clapmidi", 0.5f, "MIDI-dialect instrument: CLAP_EVENT_MIDI at their offsets");
    testEditor (plugin);
    if (argc == 4)
    {
        testModes (plugin, argv[2]);
        testCrashInGroup (plugin, argv[2], argv[3]);
    }
    else std::printf ("modes/crash-in-group skipped: no VST3 stub gain / PCRASH variant given\n");

    // Sandboxed (RH-2 LPAC): host exe and plugin staged in a folder that gets the container ACE (as main stages them).
    wchar_t tmp[MAX_PATH]; GetTempPathW (MAX_PATH, tmp);
    const std::wstring stage = std::wstring (tmp) + L"mm-clap-host-test-" + std::to_wstring (GetCurrentProcessId());
    CreateDirectoryW (stage.c_str(), nullptr);
    const std::wstring stagedHost = stage + L"\\mm-plugin-host.exe";
    const std::wstring stagedPlugin = stage + L"\\" + plugin.substr (plugin.find_last_of (L'\\') + 1);
    const bool staged = CopyFileW ((exeDir() + L"\\mm-plugin-host.exe").c_str(), stagedHost.c_str(), FALSE) && CopyFileW (plugin.c_str(), stagedPlugin.c_str(), FALSE);
    CHECK (staged, "staged host + CLAP into a Mirage-owned folder");
    mmsb::removeContainer (L"MontageMirage.ClapHostTest");
    std::wstring err;
    PSID sid = mmsb::containerSid (L"MontageMirage.ClapHostTest", err);
    CHECK (sid != nullptr, "AppContainer profile");
    if (sid) { CHECK (mmsb::grantContainerReadExecute (stage, sid, err), "container read+execute on the staging folder"); FreeSid (sid); }
    if (staged) testUnit (stagedPlugin, true, stagedHost);
    mmsb::removeContainer (L"MontageMirage.ClapHostTest");
    DeleteFileW (stagedPlugin.c_str());
    DeleteFileW (stagedHost.c_str());
    RemoveDirectoryW (stage.c_str());

    std::printf (gFailed ? "FAILED: %d check(s)\n" : "ALL PASSED\n", gFailed);
    return gFailed ? 1 : 0;
}
