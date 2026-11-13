// DAW-E6b hosting modes (docs/spec/2026-11-05-plugin-host-design.md section 16): the service-side supervisor
// (src/PluginHostSupervisor.h HostedSlot + HostProcess) with the real mm-plugin-host.exe in group mode, hosting the test-only
// Mirage Stub Gain VST3 (gain 0.5) and Mirage Stub Crash (pass-through, null write in processBlock after 0.5 s of audio).
//   modes:  shared (3 plugins, 1 process), grouped (2 groups -> 2 processes), individual (1 process each); every plugin's
//           audio is exactly gain x the previous block; unload keeps the others running; the last member ends the process.
//   crash:  group A = gain, gain (state 0.25), crash; group B = gain; individual = crash + gain. The crash stub is blamed
//           (forced bypass, crash count, restarted ALONE), its group mates restart with their state (no bypass, no crash
//           count), group B and the individual gain never notice; later crashes of the isolated stub touch nobody.
// Win32, no JUCE. Usage: mm-plugin-group-test <MirageStubGain.vst3> <MirageStubCrash.vst3>
#include "../src/PluginHostSupervisor.h"
#include <winsock2.h>

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstring>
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

static HostLaunch launchFor (const std::wstring& plugin)
{
    HostLaunch l; l.hostExe = exeDir() + L"\\mm-plugin-host.exe"; l.pluginPath = plugin; l.sandboxed = false; l.memoryLimitMb = 1024;
    return l;
}
static HostConfig cfg() { HostConfig c; c.channels = 2; c.blockFrames = kFrames; c.rate = kRate; return c; }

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
    void zero() { wet = 0; dry = 0; fade = 0; k = k.load(); }
    bool mostlyWet() const { const uint64_t n = wet + dry + fade; return n > 20 && wet * 10 >= n * 8; }
};

static bool startIn (HostedSlot& s, const std::wstring& plugin, std::shared_ptr<HostProcess> g)
{
    if (! s.configure (cfg(), launchFor (plugin))) return false;
    if (g) s.joinGroup (std::move (g));
    const HostState st = s.start();
    if (st != HostState::Ready) std::printf ("  start: %s %ls\n", hostStateName (st), s.lastError.c_str());
    return st == HostState::Ready;
}

static void testModes (const std::wstring& gain)
{
    std::printf ("modes: shared (3 plugins, 1 process), grouped (2 processes), individual, unload, last member ends the process\n");
    auto g1 = std::make_shared<HostProcess> (launchFor (gain));
    auto g2 = std::make_shared<HostProcess> (launchFor (gain));
    HostedSlot a, b, c, d, e, f, h;
    CHECK (startIn (a, gain, g1) && startIn (b, gain, g1) && startIn (c, gain, g1), "shared: three plugins loaded into one group host");
    CHECK (a.pid() != 0 && a.pid() == b.pid() && b.pid() == c.pid() && g1->pid() == a.pid() && g1->memberCount() == 3, "shared: one process");
    CHECK (startIn (f, gain, g2) && startIn (h, gain, g2), "grouped: second group loaded");
    CHECK (f.pid() == h.pid() && f.pid() != a.pid(), "grouped: one process per group");
    CHECK (startIn (d, gain, nullptr) && startIn (e, gain, nullptr), "individual: two alone");
    CHECK (d.pid() != e.pid() && d.pid() != a.pid() && d.pid() != f.pid(), "individual: one process per plugin");
    std::printf ("  pids: shared %lu/%lu/%lu grouped %lu/%lu individual %lu %lu\n", a.pid(), b.pid(), c.pid(), f.pid(), h.pid(), d.pid(), e.pid());
    {
        Pacer pa (a, 0.5f), pb (b, 0.5f), pc (c, 0.5f), pf (f, 0.5f), ph (h, 0.5f), pd (d, 0.5f), pe (e, 0.5f);
        Sleep (1200);
        std::printf ("  wet blocks: a %llu/%llu b %llu c %llu f %llu h %llu d %llu e %llu\n", (unsigned long long) pa.wet.load(), (unsigned long long) pa.k.load(),
            (unsigned long long) pb.wet.load(), (unsigned long long) pc.wet.load(), (unsigned long long) pf.wet.load(), (unsigned long long) ph.wet.load(),
            (unsigned long long) pd.wet.load(), (unsigned long long) pe.wet.load());
        CHECK (pa.mostlyWet() && pb.mostlyWet() && pc.mostlyWet(), "shared: each plugin's audio = 0.5 x previous block (>= 80 %)");
        CHECK (pf.mostlyWet() && ph.mostlyWet(), "grouped: routed correctly");
        CHECK (pd.mostlyWet() && pe.mostlyWet(), "individual: routed correctly");
        // unload one member: the others keep running in the same process
        const DWORD pid = a.pid();
        c.stop();
        pa.zero(); pb.zero();
        Sleep (600);
        CHECK (g1->memberCount() == 2 && a.pid() == pid && a.poll (2000, false) == HostState::Ready, "unload: process and other members stay");
        CHECK (pa.mostlyWet() && pb.mostlyWet(), "unload: the other members keep processing");
        pa.halt(); pb.halt(); pc.halt(); pf.halt(); ph.halt(); pd.halt(); pe.halt();
    }
    HANDLE ph = OpenProcess (SYNCHRONIZE, FALSE, a.pid());
    a.stop(); b.stop();
    CHECK (ph != nullptr && WaitForSingleObject (ph, 3000) == WAIT_OBJECT_0 && g1->pid() == 0, "last member left: the group process ended");
    if (ph) CloseHandle (ph);
    f.stop(); h.stop(); d.stop(); e.stop();
}

// ---- state patch (as plugin_host_test.cpp): JUCE MemoryBlock base64 inside the host's VST3 state XML ----------------------
static const char kJ64[] = ".ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+";
static bool j64Decode (const std::string& s, std::vector<uint8_t>& out)
{
    const size_t dot = s.find ('.');
    if (dot == std::string::npos) return false;
    const size_t n = (size_t) std::atoll (s.substr (0, dot).c_str());
    out.assign (n, 0);
    size_t bit = 0;
    for (size_t i = dot + 1; i < s.size() && bit < n * 8; ++i, bit += 6)
    {
        const char* p = std::strchr (kJ64, s[i]);
        if (! p || ! *p) return false;
        const uint32_t v = (uint32_t) (p - kJ64);
        for (int b = 0; b < 6 && bit + b < n * 8; ++b) if (v & (1u << b)) out[(bit + b) >> 3] |= (uint8_t) (1u << ((bit + b) & 7));
    }
    return true;
}
static std::string j64Encode (const std::vector<uint8_t>& d)
{
    std::string s = std::to_string (d.size()) + ".";
    const size_t chars = (d.size() * 8 + 5) / 6;
    for (size_t i = 0; i < chars; ++i)
    {
        uint32_t v = 0;
        for (int b = 0; b < 6; ++b) { const size_t bit = i * 6 + b; if (bit < d.size() * 8 && (d[bit >> 3] >> (bit & 7)) & 1) v |= 1u << b; }
        s += kJ64[v];
    }
    return s;
}
static std::vector<uint8_t> patchGain (const std::vector<uint8_t>& a, const char* gain6)
{
    const std::string text (a.begin(), a.end());
    const size_t open = text.find ("<IComponent>"), close = text.find ("</IComponent>");
    if (open == std::string::npos || close == std::string::npos) return {};
    const size_t from = open + 12;
    std::vector<uint8_t> comp;
    if (! j64Decode (text.substr (from, close - from), comp)) return {};
    const std::string cs (comp.begin(), comp.end());
    const size_t at = cs.find ("MMGAIN=");
    if (at == std::string::npos) return {};
    std::memcpy (comp.data() + at + 7, gain6, 6);
    const std::string enc = j64Encode (comp);
    if (enc.size() != close - from) return {};
    std::vector<uint8_t> b = a;
    std::memcpy (b.data() + from, enc.data(), enc.size());
    return b;
}

static void pollAll (std::initializer_list<HostedSlot*> slots, int ms)
{
    const int64_t until = nowMs() + ms;
    while (nowMs() < until) { for (auto* s : slots) s->poll (2000, true); Sleep (20); }
}

static void testCrashIsolation (const std::wstring& gain, const std::wstring& crash)
{
    std::printf ("crash isolation: group A = gain, gain (state 0.25), crash stub; group B = gain; individual = crash stub + gain\n");
    auto gA = std::make_shared<HostProcess> (launchFor (gain));
    auto gB = std::make_shared<HostProcess> (launchFor (gain));
    HostedSlot a, b, x, c, y, d;
    CHECK (startIn (a, gain, gA) && startIn (b, gain, gA) && startIn (x, crash, gA), "group A loaded (gain, gain, crash stub)");
    CHECK (startIn (c, gain, gB), "group B loaded");
    CHECK (startIn (y, crash, nullptr) && startIn (d, gain, nullptr), "individual crash stub + gain loaded");
    CHECK (a.pid() == x.pid() && a.pid() != c.pid() && y.pid() != d.pid(), "processes as configured");
    // b runs at gain 0.25 through its state; the runner's restoreOnReady is modelled by onReady (last good state)
    std::vector<uint8_t> st, patched;
    CHECK (b.getState ([&] (uint32_t n) { st.resize (n); return st.data(); }) == StateResult::Ok, "state read");
    patched = patchGain (st, "0.2500");
    CHECK (! patched.empty() && b.setState (patched.data(), (uint32_t) patched.size()) == StateResult::Ok, "state 0.25 applied");
    int restored = 0;
    b.onReady = [&] (HostedSlot& s) { if (s.setState (patched.data(), (uint32_t) patched.size()) == StateResult::Ok) ++restored; };
    const DWORD pidA = a.pid(), pidC = c.pid(), pidD = d.pid();

    Pacer pa (a, 0.5f), pb (b, 0.25f), px (x, 1.0f), pc (c, 0.5f), py (y, 1.0f), pd (d, 0.5f);
    // the crash stubs crash after 0.5 s of audio; poll as the runners do until the first crash was handled
    const int64_t until = nowMs() + 6000;
    while (nowMs() < until && (x.crashes == 0 || a.collateral == 0 || b.collateral == 0 || y.crashes == 0)) { pollAll ({ &a, &b, &x, &c, &y, &d }, 40); }
    std::printf ("  after the first crash: x crashes %u collateral %u grouped %d bypass %d | a crashes %u collateral %u | b crashes %u collateral %u restored %d | c %u/%u | y crashes %u | d %u/%u\n",
        x.crashes, x.collateral, (int) x.inGroup(), (int) x.client.forceBypass.load(), a.crashes, a.collateral, b.crashes, b.collateral, restored,
        c.crashes, c.collateral, y.crashes, d.crashes, d.collateral);
    CHECK (x.crashes >= 1 && x.collateral == 0 && ! x.inGroup() && x.client.forceBypass.load(), "crash stub blamed: crashed, bypassed, restarted alone");
    CHECK (x.state == HostState::Ready && x.pid() != a.pid(), "blamed plugin runs in its own process now (auto-isolation)");
    CHECK (a.crashes == 0 && a.collateral == 1 && ! a.client.forceBypass.load() && a.inGroup(), "group mate a: restarted, not bypassed, no crash counted");
    CHECK (b.crashes == 0 && b.collateral == 1 && ! b.client.forceBypass.load() && restored == 1, "group mate b: restarted with its state restored");
    CHECK (a.state == HostState::Ready && a.pid() == b.pid() && a.pid() != pidA, "group mates share a fresh group process");
    CHECK (c.crashes == 0 && c.collateral == 0 && c.pid() == pidC, "group B untouched (same process, no restart)");
    CHECK (y.crashes >= 1 && d.crashes == 0 && d.collateral == 0 && d.pid() == pidD, "individual: the crash stub crashed only its own host");
    // after recovery everybody but the blamed stubs processes again: a at 0.5, b at 0.25 (restored state), c, d unchanged
    pa.zero(); pb.zero(); pc.zero(); pd.zero();
    pollAll ({ &a, &b, &x, &c, &y, &d }, 1500); // the isolated stubs crash again meanwhile (alone)
    std::printf ("  recovered: a wet %llu/%llu b wet %llu c wet %llu d wet %llu; x crashes %u y crashes %u; a/b collateral %u/%u\n",
        (unsigned long long) pa.wet.load(), (unsigned long long) (pa.wet + pa.dry + pa.fade), (unsigned long long) pb.wet.load(),
        (unsigned long long) pc.wet.load(), (unsigned long long) pd.wet.load(), x.crashes, y.crashes, a.collateral, b.collateral);
    CHECK (pa.mostlyWet(), "a processes again (0.5 x previous block)");
    CHECK (pb.mostlyWet(), "b processes again at its restored gain 0.25");
    CHECK (pc.mostlyWet() && pd.mostlyWet(), "group B and the individual gain kept processing");
    CHECK (a.collateral == 1 && b.collateral == 1, "later crashes of the isolated stub no longer touch its old group");
    pa.halt(); pb.halt(); px.halt(); pc.halt(); py.halt(); pd.halt();
    a.stop(); b.stop(); x.stop(); c.stop(); y.stop(); d.stop();
}

static void testKillBlame (const std::wstring& gain)
{
    std::printf ("kill blame: a member that kills the group (hang / protocol fault / test hook) is the one blamed\n");
    auto g = std::make_shared<HostProcess> (launchFor (gain));
    HostedSlot a, b;
    CHECK (startIn (a, gain, g) && startIn (b, gain, g), "two members");
    a.kill();
    Sleep (100);
    pollAll ({ &a, &b }, 300);
    CHECK (a.crashes == 1 && ! a.inGroup() && b.crashes == 0 && b.collateral == 1 && b.inGroup(), "killer blamed and isolated, the other restarted in the group");
    a.stop(); b.stop();
}

// ---- DAW-E6b cp4: memory per host and handoff cost per mode (8 stub gains) ------------------------------------------------
// Memory: private bytes of every distinct host process (sum). Handoff: lockstep round trip per block (publish -> host
// processes -> result back), 2000 blocks per slot, all 8 slots driven at once from 8 threads (as 8 tracks of one callback
// would), plus one slot alone with the other 7 loaded and idle. Live latency added per handoff is fixed by design (effect:
// 2 blocks, instrument: 1 block) in every mode; it is reported, not measured.
static void bench (const std::wstring& gain)
{
    constexpr int kN = 8, kBlocks = 2000;
    struct Mode { const char* name; int groups; };
    const Mode modes[] = { { "individual", 0 }, { "grouped (2 x 4)", 2 }, { "shared (1 x 8)", 1 } };
    std::printf ("bench: %d stub gains, %u frames @ %u Hz, %d lockstep blocks per slot\n", kN, kFrames, kRate, kBlocks);
    std::printf ("BENCH | mode | processes | memory MiB (sum) | MiB per plugin | start ms (all) | rtt us 1 active (median/p99) | rtt us 8 concurrent (median/p99)\n");
    for (const Mode& m : modes)
    {
        std::vector<std::shared_ptr<HostProcess>> gs;
        for (int i = 0; i < m.groups; ++i) gs.push_back (std::make_shared<HostProcess> (launchFor (gain)));
        std::vector<std::unique_ptr<HostedSlot>> slots;
        const int64_t t0 = nowMs();
        bool ok = true;
        for (int i = 0; i < kN; ++i)
        {
            slots.push_back (std::make_unique<HostedSlot>());
            ok = ok && startIn (*slots.back(), gain, m.groups ? gs[(size_t) (i % m.groups)] : nullptr);
        }
        const int64_t startMs = nowMs() - t0;
        CHECK (ok, "bench: all slots ready");
        if (! ok) return;
        Sleep (500); // settle
        std::vector<DWORD> pids;
        uint32_t mem = 0;
        for (auto& s : slots) if (std::find (pids.begin(), pids.end(), s->pid()) == pids.end()) { pids.push_back (s->pid()); mem += s->memoryMb(); }
        auto rtt = [&] (HostedSlot& s, std::vector<double>& us) {
            Blk b;
            for (int k = 0; k < kBlocks; ++k)
            {
                fill (b, (uint64_t) k);
                const auto a = std::chrono::steady_clock::now();
                if (! s.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000)) { us.clear(); return; }
                us.push_back ((double) std::chrono::duration_cast<std::chrono::nanoseconds> (std::chrono::steady_clock::now() - a).count() / 1000.0);
            }
        };
        auto stats = [] (std::vector<double> v, double& med, double& p99) { std::sort (v.begin(), v.end()); med = v.empty() ? -1 : v[v.size() / 2]; p99 = v.empty() ? -1 : v[(size_t) ((double) v.size() * 0.99)]; };
        std::vector<double> one; rtt (*slots[0], one);
        std::vector<std::vector<double>> each ((size_t) kN);
        {
            std::vector<std::thread> th;
            for (int i = 0; i < kN; ++i) th.emplace_back ([&, i] { rtt (*slots[(size_t) i], each[(size_t) i]); });
            for (auto& t : th) t.join();
        }
        std::vector<double> all;
        for (auto& v : each) all.insert (all.end(), v.begin(), v.end());
        double m1 = 0, p1 = 0, m8 = 0, p8 = 0;
        stats (one, m1, p1); stats (all, m8, p8);
        CHECK (! one.empty() && all.size() == (size_t) kN * kBlocks, "bench: every lockstep block came back");
        std::printf ("BENCH | %s | %zu | %u | %.1f | %lld | %.0f / %.0f | %.0f / %.0f\n", m.name, pids.size(), mem, (double) mem / kN, (long long) startMs, m1, p1, m8, p8);
        for (auto& s : slots) s->stop();
    }
    std::printf ("BENCH | live latency added per handoff (all modes): effect 2 x %u = %u samples (%.2f ms), instrument 1 x %u samples\n", kFrames, 2 * kFrames, 2000.0 * kFrames / kRate, kFrames);
}

int main (int argc, char** argv)
{
    if (argc < 3) { std::printf ("usage: mm-plugin-group-test <MirageStubGain.vst3> <MirageStubCrash.vst3> [--bench]\n"); return 2; }
    auto wide = [] (const char* s) { const int n = MultiByteToWideChar (CP_UTF8, 0, s, -1, nullptr, 0); std::wstring w ((size_t) n, L'\0'); MultiByteToWideChar (CP_UTF8, 0, s, -1, w.data(), n); w.resize ((size_t) n - 1); return w; };
    const std::wstring gain = wide (argv[1]), crash = wide (argv[2]);
    if (argc >= 4 && std::strcmp (argv[3], "--bench") == 0)
    {
        bench (gain);
        std::printf (gFailed ? "FAILED: %d check(s)\n" : "ALL PASSED\n", gFailed);
        return gFailed ? 1 : 0;
    }
    testModes (gain);
    testKillBlame (gain);
    testCrashIsolation (gain, crash);
    std::printf (gFailed ? "FAILED: %d check(s)\n" : "ALL PASSED\n", gFailed);
    return gFailed ? 1 : 0;
}
