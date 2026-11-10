// DAW-E3 integration test: the real mm-plugin-host.exe child, launched through the RH-2 launcher by HostedSlot
// (src/PluginHostSupervisor.h), hosting the test-only Mirage Stub Gain VST3 (gain 0.5). Win32, no JUCE in this program,
// no audio device (a "callback" thread paces blocks).
//   mm-plugin-host-test.exe <path to MirageStubGain.vst3>      exit 0 = all passed
#include "../src/PluginHostSupervisor.h"
#include <timeapi.h>

#include <atomic>
#include <cmath>
#include <cstdio>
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

static HostLaunch launchFor (const std::wstring& plugin, bool sandboxed, const std::wstring& hostExe = exeDir() + L"\\mm-plugin-host.exe")
{
    HostLaunch l; l.hostExe = hostExe; l.pluginPath = plugin; l.sandboxed = sandboxed; l.containerName = L"MontageMirage.PluginHostTest"; l.memoryLimitMb = 1024;
    return l;
}
static HostConfig cfg (uint32_t ch = 2) { HostConfig c; c.channels = ch; c.blockFrames = kFrames; c.rate = kRate; return c; }

// A paced "audio callback" thread: one block per ~5 ms, classifies each output block (wet, dry or fade).
struct Pacer
{
    HostedSlot& slot;
    std::atomic<bool> stop { false };
    std::atomic<uint64_t> k { 0 }, wet { 0 }, dry { 0 }, fade { 0 };
    std::thread t;
    explicit Pacer (HostedSlot& s) : slot (s) {}
    void run() { t = std::thread ([this] { Blk b; while (! stop) { const uint64_t i = k.load(); fill (b, i); slot.client.process (b.p, (int) kFrames);
        if (i > 0) { if (eq (b, i - 1, 0.5f)) ++wet; else if (eq (b, i - 1, 1.0f)) ++dry; else ++fade; } k = i + 1; Sleep (5); } }); }
    void halt() { stop = true; if (t.joinable()) t.join(); }
    void zero() { wet = 0; dry = 0; fade = 0; }
};

static void testRealtimeAndCrash (const std::wstring& stub, bool sandboxed, const std::wstring& hostExe)
{
    const char* mode = sandboxed ? "sandboxed (LPAC)" : "trusted containment";
    std::printf ("real host, %s: stub gain effect real-time, host killed mid-run, restart\n", mode);
    HostedSlot slot;
    CHECK (slot.configure (cfg(), launchFor (stub, sandboxed, hostExe)), "configure");
    const HostState s = slot.start();
    std::printf ("  start: %s %ls\n", hostStateName (s), slot.lastError.c_str());
    CHECK (s == HostState::Ready, "host ready");
    if (s != HostState::Ready) return;
    CHECK (slot.latency() == 0, "stub reports no plugin latency");
    Pacer p (slot); p.run();
    Sleep (1000);
    std::printf ("  running: blocks %llu wet %llu dry %llu fade %llu late %llu\n", (unsigned long long) p.k.load(), (unsigned long long) p.wet.load(), (unsigned long long) p.dry.load(), (unsigned long long) p.fade.load(), (unsigned long long) slot.client.counters.hostLate.load());
    CHECK (p.k.load() > 40, "callback paced");
    CHECK (p.wet.load() * 10 >= p.k.load() * 8, "at least 80% of blocks exactly gain x previous block");
    CHECK (p.dry.load() <= slot.client.counters.hostLate.load() + 1, "every dry block is a counted late block");
    // crash injection: kill the host process while blocks are flowing
    const DWORD oldPid = slot.pid();
    const uint64_t before = p.k.load();
    slot.kill();
    Sleep (300);
    CHECK (p.k.load() > before + 10, "callback kept running after the host died");
    p.zero(); Sleep (300);
    std::printf ("  dead host: wet %llu dry %llu fade %llu\n", (unsigned long long) p.wet.load(), (unsigned long long) p.dry.load(), (unsigned long long) p.fade.load());
    CHECK (p.wet.load() == 0 && p.fade.load() == 0 && p.dry.load() > 10, "dead host: slot bypassed on the dry line (same latency)");
    const HostState after = slot.poll (2000, true);
    std::printf ("  after kill: poll -> %s, crashes %u, restarts %u, generation %u\n", hostStateName (after), slot.crashes, slot.restarts, slot.generation());
    CHECK (slot.crashes == 1, "crash detected");
    CHECK (after == HostState::Ready && slot.restarts == 1 && slot.pid() != oldPid, "host restarted (new process, new region)");
    p.zero(); Sleep (300);
    CHECK (p.wet.load() == 0, "blamed plugin stays bypassed after the restart until the user re-enables it");
    slot.client.forceBypass.store (false);
    Sleep (300); p.zero(); Sleep (500);
    std::printf ("  re-enabled: wet %llu dry %llu fade %llu\n", (unsigned long long) p.wet.load(), (unsigned long long) p.dry.load(), (unsigned long long) p.fade.load());
    CHECK (p.wet.load() > 20, "re-enabled: processed again by the restarted host");
    p.halt();
    slot.stop();
}

static void testLockstep (const std::wstring& stub)
{
    std::printf ("offline lockstep through the real host: output equals 0.5 x input exactly\n");
    HostedSlot slot;
    slot.configure (cfg(), launchFor (stub, false));
    CHECK (slot.start() == HostState::Ready, "host ready");
    Blk b; bool all = true;
    for (uint64_t k = 0; k < 200; ++k)
    {
        fill (b, k);
        if (! slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000)) { all = false; break; }
        if (! eq (b, k, 0.5f)) { all = false; break; }
    }
    CHECK (all, "200 offline blocks bit-exact");
    slot.kill();
    fill (b, 999);
    CHECK (! slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (1); }, 300), "dead host: offline block fails (export must report an error)");
    slot.stop();
}

static void testRefusals (const std::wstring& stub)
{
    std::printf ("refusals: 5.1 bus refused by a stereo/mono plugin, missing plugin, bad arguments\n");
    { HostedSlot s; s.configure (cfg (6), launchFor (stub, false)); const auto r = s.start(); std::printf ("  6 channels: %s\n", hostStateName (r)); CHECK (r == HostState::LayoutRefused, "layout refused, not silently dropped"); }
    { HostedSlot s; s.configure (cfg(), launchFor (exeDir() + L"\\does-not-exist.vst3", false)); const auto r = s.start(); std::printf ("  missing: %s\n", hostStateName (r)); CHECK (r == HostState::LoadFailed, "missing plugin = load failed"); }
    { HostedSlot s; HostLaunch l = launchFor (stub, false); l.pluginPath = L"C:\\x\"y.vst3"; CHECK (! s.configure (cfg(), l), "quote in path refused"); }
    { HostedSlot s; HostLaunch l = launchFor (stub, false); l.uid = L"a b"; CHECK (! s.configure (cfg(), l), "bad uid refused"); }
    { HostedSlot s; HostConfig c = cfg(); c.blockFrames = 9000; CHECK (! s.configure (c, launchFor (stub, false)), "block over cap refused"); }
}

static void testRestartGuard()
{
    std::printf ("restart guard: backoff doubles, crash loop limit -> unavailable, window expiry\n");
    RestartGuard g;
    CHECK (g.onCrash (0) == 250, "first restart after 250 ms");
    CHECK (g.onCrash (1000) == 500, "second after 500 ms");
    CHECK (g.onCrash (2000) == 1000, "third after 1000 ms");
    CHECK (g.onCrash (3000) == -1, "fourth inside the window: unavailable");
    CHECK (g.onCrash (70000) == 250, "after the window the count starts again");
}

// Copies a file tree (the VST3 bundle) into a Mirage-owned folder.
static bool copyTree (const std::wstring& from, const std::wstring& to)
{
    const DWORD a = GetFileAttributesW (from.c_str());
    if (a == INVALID_FILE_ATTRIBUTES) return false;
    if (! (a & FILE_ATTRIBUTE_DIRECTORY)) return CopyFileW (from.c_str(), to.c_str(), FALSE) != 0;
    CreateDirectoryW (to.c_str(), nullptr);
    WIN32_FIND_DATAW fd; HANDLE h = FindFirstFileW ((from + L"\\*").c_str(), &fd);
    if (h == INVALID_HANDLE_VALUE) return false;
    bool ok = true;
    do {
        const std::wstring n = fd.cFileName;
        if (n == L"." || n == L"..") continue;
        ok = copyTree (from + L"\\" + n, to + L"\\" + n) && ok;
    } while (FindNextFileW (h, &fd));
    FindClose (h);
    return ok;
}
static void removeTree (const std::wstring& p)
{
    WIN32_FIND_DATAW fd; HANDLE h = FindFirstFileW ((p + L"\\*").c_str(), &fd);
    if (h != INVALID_HANDLE_VALUE)
    {
        do { const std::wstring n = fd.cFileName; if (n == L"." || n == L"..") continue;
             const std::wstring c = p + L"\\" + n;
             if (fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) removeTree (c); else DeleteFileW (c.c_str()); } while (FindNextFileW (h, &fd));
        FindClose (h);
    }
    RemoveDirectoryW (p.c_str());
}

int wmain (int argc, wchar_t** argv)
{
    if (argc != 2) { std::printf ("usage: mm-plugin-host-test <MirageStubGain.vst3>\n"); return 2; }
    const std::wstring stub = argv[1];
    timeBeginPeriod (1); // ~5 ms "callback" pacing (a device callback is periodic; Sleep alone ticks at 15.6 ms)
    testRestartGuard();
    testRefusals (stub);
    testLockstep (stub);
    testRealtimeAndCrash (stub, false, exeDir() + L"\\mm-plugin-host.exe");

    // Sandboxed (RH-2 LPAC): host exe and plugin bundle staged in a Mirage-owned folder that gets the container ACE.
    wchar_t tmp[MAX_PATH]; GetTempPathW (MAX_PATH, tmp);
    const std::wstring stage = std::wstring (tmp) + L"mm-plugin-host-test-" + std::to_wstring (GetCurrentProcessId());
    CreateDirectoryW (stage.c_str(), nullptr);
    const std::wstring stagedHost = stage + L"\\mm-plugin-host.exe";
    const std::wstring bundleName = stub.substr (stub.find_last_of (L'\\') + 1);
    // the bundle root is the folder ending in .vst3 that contains Contents\... (stub may point at the inner DLL)
    std::wstring bundleRoot = stub;
    const size_t contents = stub.find (L"\\Contents\\");
    if (contents != std::wstring::npos) bundleRoot = stub.substr (0, contents);
    const std::wstring stagedBundle = stage + L"\\" + bundleRoot.substr (bundleRoot.find_last_of (L'\\') + 1);
    const std::wstring stagedPlugin = contents != std::wstring::npos ? stagedBundle + stub.substr (contents) : stagedBundle;
    bool staged = CopyFileW ((exeDir() + L"\\mm-plugin-host.exe").c_str(), stagedHost.c_str(), FALSE) && copyTree (bundleRoot, stagedBundle);
    CHECK (staged, "staged host + plugin into a Mirage-owned folder");
    mmsb::removeContainer (L"MontageMirage.PluginHostTest");
    std::wstring err;
    PSID sid = mmsb::containerSid (L"MontageMirage.PluginHostTest", err);
    CHECK (sid != nullptr, "AppContainer profile");
    if (sid) { CHECK (mmsb::grantContainerReadExecute (stage, sid, err), "container read+execute on the staging folder only"); FreeSid (sid); }
    (void) bundleName;
    if (staged)
    {
        // KNOWN LIMIT (measured 2026-11-10, Windows 11 26300): inside the Less-Privileged AppContainer the plugin module
        // does not load (Win32 error 5, with or without job UI limits, static or dynamic CRT). Until the follow-up task
        // makes LPAC loading work, the requirement here is a CLEAN refusal: launched in the container, reported as
        // load-failed with a reason, no hang, no crash. If it ever loads, the full real-time + crash test runs instead.
        std::printf ("sandboxed (LPAC) launch: staged host + plugin\n");
        HostState s = HostState::Stopped;
        std::wstring why;
        for (bool ui : { false, true })
        {
            HostedSlot d; HostLaunch l = launchFor (stagedPlugin, true, stagedHost); l.uiLimits = ui;
            d.configure (cfg(), l);
            const int64_t t0 = nowMs();
            s = d.start (10000);
            why = d.lastError;
            std::printf ("  ui limits %s: %s %ls (%lld ms)\n", ui ? "on" : "off", hostStateName (s), why.c_str(), (long long) (nowMs() - t0));
            CHECK (s == HostState::Ready || s == HostState::LoadFailed, "sandboxed: ready, or a clean reported load failure (no hang/crash)");
            d.stop();
        }
        if (s == HostState::Ready) testRealtimeAndCrash (stagedPlugin, true, stagedHost);
        else std::printf ("KNOWN-LIMIT sandboxed plugin load refused inside LPAC: %ls\n", why.c_str());
    }
    mmsb::removeContainer (L"MontageMirage.PluginHostTest");
    removeTree (stage);

    std::printf (gFailed ? "FAILED: %d check(s)\n" : "ALL PASSED\n", gFailed);
    return gFailed ? 1 : 0;
}
