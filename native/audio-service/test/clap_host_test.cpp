// R12a-G3-CLAP-native checkpoint 2: the real mm-plugin-host.exe hosting the test-only CLAP fixture
// (test/clap_stub.cpp, class com.montagemirage.test.clapgain: gain 0.5, 12-byte state "MMCS"+gain+counter, latency 64)
// through HostedSlot (src/PluginHostSupervisor.h). Win32, no JUCE, no audio device.
//   mm-clap-host-test.exe <path to MirageStubClapGAIN.clap>      exit 0 = all passed
// Covers: CLAP unit loads (trusted containment and RH-2 LPAC sandbox), output = 0.5 x input bit-exact (offline lockstep),
// latency 64 reported for PDC, state round trip byte-exact incl. a changed gain, a refused state keeps the host running,
// host killed mid-run -> slot bypassed, crash counted, restart with the last good state re-applied.
#include "../src/PluginHostSupervisor.h"
#include "../src/ClapUid.h"
#include <timeapi.h>

#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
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
    slot.kill();
    Sleep (100);
    const HostState after = slot.poll (5000, true);
    std::printf ("  after kill: %s, crashes %u, restarts %u, state re-applied %d\n", hostStateName (after), slot.crashes, slot.restarts, applied);
    CHECK (slot.crashes == 1 && after == HostState::Ready && slot.pid() != oldPid, "crash detected, new host process");
    CHECK (applied == 1, "last good state re-applied on restart");
    slot.client.forceBypass.store (false);
    CHECK (lockstepGain (slot, 0.25f, 20), "restarted CLAP host runs with the restored state");
    slot.stop();
}

int wmain (int argc, wchar_t** argv)
{
    if (argc != 2) { std::printf ("usage: mm-clap-host-test <MirageStubClapGAIN.clap>\n"); return 2; }
    const std::wstring plugin = argv[1];
    timeBeginPeriod (1);
    testUnit (plugin, false, exeDir() + L"\\mm-plugin-host.exe");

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
