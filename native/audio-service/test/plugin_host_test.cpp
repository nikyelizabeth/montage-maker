// DAW-E3 integration test: the real mm-plugin-host.exe child, launched through the RH-2 launcher by HostedSlot
// (src/PluginHostSupervisor.h), hosting the test-only Mirage Stub Gain VST3 (gain 0.5). Win32, no JUCE in this program,
// no audio device (a "callback" thread paces blocks).
//   mm-plugin-host-test.exe <path to MirageStubGain.vst3> [<path to MirageStubInstrument.vst3>]      exit 0 = all passed
// DAW-E3b: with the second argument the stub instrument (kind i) is hosted too (MIDI offsets, cap, latency, crash).
#include "../src/PluginHostSupervisor.h"
#include <winsock2.h>
#include <timeapi.h>

#include <algorithm>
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

// ---- DAW-E4a: plugin state through the mailbox --------------------------------------------------------------------------
// JUCE's MemoryBlock base64 ("<size>.<chars>", 6 bits per char, little-endian bit order) as used by the host's VST3 state
// XML (<IComponent>...). Test-only, to patch the stub's "MMGAIN=0.5000" without changing any length.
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
// Returns a copy of the host state `a` with the stub's gain text replaced (same length), or empty on failure.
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

// Waits (bounded) until the process with this id has ended (an already-gone process counts as ended).
static bool waitPidExit (DWORD pid, int ms)
{
    HANDLE h = OpenProcess (SYNCHRONIZE, FALSE, pid);
    if (! h) return true;
    const bool ended = WaitForSingleObject (h, (DWORD) ms) == WAIT_OBJECT_0;
    CloseHandle (h);
    return ended;
}

static void testState (const std::wstring& stub)
{
    std::printf ("plugin state (DAW-E4a): get, set gain 0.25 via state, byte-identical read-back, refusals, restore on restart\n");
    HostedSlot slot;
    slot.configure (cfg(), launchFor (stub, false));
    CHECK (slot.start() == HostState::Ready, "host ready");
    std::vector<uint8_t> a, c;
    StateResult r = slot.getState ([&] (uint32_t n) { a.resize (n); return a.data(); });
    std::printf ("  get: %s, %zu bytes\n", stateResultName (r), a.size());
    CHECK (r == StateResult::Ok && a.size() > 13, "default state read");
    CHECK (lockstepGain (slot, 0.5f, 20), "default gain 0.5");
    const std::vector<uint8_t> b = patchGain (a, "0.2500");
    CHECK (! b.empty() && b != a, "state patched to gain 0.25 (same length)");
    if (b.empty()) { slot.stop(); return; }
    r = slot.setState (b.data(), (uint32_t) b.size());
    std::printf ("  set 0.25: %s\n", stateResultName (r));
    CHECK (r == StateResult::Ok, "state applied");
    CHECK (lockstepGain (slot, 0.25f, 50), "after setState the plugin runs at gain 0.25 (bit-exact)");
    r = slot.getState ([&] (uint32_t n) { c.resize (n); return c.data(); });
    CHECK (r == StateResult::Ok && c == b, "read-back byte-identical to the state that was set");

    // Malformed state: refused by the host without calling the plugin; host alive, gain unchanged.
    std::vector<uint8_t> junk (4096, 0x5A);
    r = slot.setState (junk.data(), (uint32_t) junk.size());
    std::printf ("  malformed: %s\n", stateResultName (r));
    CHECK (r == StateResult::Refused, "malformed state refused");
    CHECK (slot.poll (2000, false) == HostState::Ready, "host still running after a malformed state");
    CHECK (lockstepGain (slot, 0.25f, 10), "gain unchanged after the refused state");
    // Oversize: refused before anything is sent.
    std::vector<uint8_t> big (1, 0);
    CHECK (slot.setState (big.data(), kStateCap + 1) == StateResult::TooLarge, "state over 16 MiB refused before sending");
    CHECK (slot.stateChannelOpen(), "channel still open after refusals");

    // Crash restart: onReady re-applies the last good state before the audio client attaches.
    int applied = 0;
    slot.onReady = [&] (HostedSlot& s) { if (s.setState (b.data(), (uint32_t) b.size()) == StateResult::Ok) ++applied; };
    const DWORD deadPid = slot.pid();
    slot.kill();
    // kill() is an asynchronous TerminateProcess: wait on the process itself, never a fixed sleep, so poll() always sees a dead host.
    CHECK (waitPidExit (deadPid, 10000), "killed host process ended");
    const HostState after = slot.poll (2000, true);
    CHECK (after == HostState::Ready && applied == 1, "restarted host got the state in onReady");
    slot.client.forceBypass.store (false);
    CHECK (lockstepGain (slot, 0.25f, 20), "restarted host runs at the restored gain 0.25 from its first block");
    slot.stop();
}

// ---- DAW-E5a: plugin editor window through the host (design section 15) ---------------------------------------------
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
    if (std::wstring (t) == L"JUCEWindow") return TRUE; // JUCE's hidden message window
    w->h = h; return FALSE;
}
static HWND editorWindowOf (DWORD pid) { HostWin w; w.pid = pid; EnumWindows (findHostWin, (LPARAM) &w); return w.h; }

static EditorDesired desired (uint32_t op, uint32_t mode, int32_t x, int32_t y, int32_t w, int32_t h, const wchar_t* title = L"")
{
    EditorDesired d; d.op = op; d.mode = mode; d.r = { x, y, w, h };
    for (const wchar_t* t = title; *t && d.titleLen < kEditorTitleMax; ++t) d.title[d.titleLen++] = (uint16_t) *t;
    return d;
}
// Waits (bounded) until the host acknowledged command `n`; returns its report.
static bool waitAck (HostedSlot& slot, uint32_t n, EditorClient::Report& r, int ms = 5000)
{
    const int64_t until = nowMs() + ms;
    while (nowMs() < until) { if (slot.editorRead (r) && r.ackSeq >= n) return true; Sleep (10); }
    return false;
}

static void testEditor (const std::wstring& stub)
{
    std::printf ("plugin editor (DAW-E5a): show, move, hide, close the stub editor; malformed command refused; processing exact\n");
    HostedSlot slot;
    slot.configure (cfg(), launchFor (stub, false));
    CHECK (slot.start() == HostState::Ready, "host ready");
    if (slot.state != HostState::Ready) return;
    // Offline lockstep on its own thread the whole time: every block must stay exactly 0.5 x input.
    std::atomic<bool> stop { false };
    std::atomic<uint64_t> good { 0 }, bad { 0 };
    std::thread proc ([&] {
        Blk b; uint64_t k = 0;
        while (! stop) { fill (b, k); if (slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000) && eq (b, k, 0.5f)) ++good; else ++bad; ++k; }
    });
    EditorClient::Report r;
    // show at (120, 140) with the editor's own size
    uint32_t n = slot.editorPublish (desired (kEdShow, kModeShown, 120, 140, 0, 0, L"Mirage Stub Gain - Bass\x202E"));
    CHECK (n > 0, "show published");
    CHECK (waitAck (slot, n, r) && r.ackStatus == kAckApplied && r.state == kEdStateShown, "host reports the editor shown");
    Sleep (100); slot.editorRead (r);
    std::printf ("  shown: rect %d,%d %dx%d flags %u\n", r.r.x, r.r.y, r.r.w, r.r.h, r.flags);
    CHECK (r.r.x == 120 && r.r.y == 140 && r.r.w > 200 && r.r.h > 100, "editor at the given physical position, own size");
    CHECK (r.flags == kEdFlagResizable, "resizable editor reported as such");
    HWND h = editorWindowOf (slot.pid());
    CHECK (h != nullptr && IsWindowVisible (h), "a visible editor window belongs to the host");
    if (h)
    {
        const LONG_PTR ex = GetWindowLongPtrW (h, GWL_EXSTYLE);
        CHECK ((ex & WS_EX_TOOLWINDOW) && ! (ex & WS_EX_APPWINDOW), "tool window: not in the taskbar or Alt-Tab");
        CHECK (GetParent (h) == nullptr && GetWindow (h, GW_OWNER) == nullptr, "top-level, no parent or owner");
        CHECK (GetForegroundWindow() != h, "shown without taking the focus");
        wchar_t t[160] = {}; GetWindowTextW (h, t, 160);
        CHECK (std::wstring (t) == L"Mirage Stub Gain - Bass", "title set, bidi override stripped");
        CHECK (GetAwarenessFromDpiAwarenessContext (GetWindowDpiAwarenessContext (h)) == DPI_AWARENESS_PER_MONITOR_AWARE, "per-monitor DPI aware window");
    }
    // move + resize within the limits, then a size over the limit is constrained
    n = slot.editorPublish (desired (kEdMove, kModeShown, 300, 200, 500, 300));
    CHECK (waitAck (slot, n, r), "move acknowledged");
    Sleep (100); slot.editorRead (r);
    std::printf ("  moved: rect %d,%d %dx%d\n", r.r.x, r.r.y, r.r.w, r.r.h);
    CHECK (r.r.x == 300 && r.r.y == 200 && r.r.w == 500 && r.r.h == 300, "moved and resized");
    n = slot.editorPublish (desired (kEdMove, kModeShown, 300, 200, 4000, 3000));
    CHECK (waitAck (slot, n, r), "oversize move acknowledged");
    Sleep (100); slot.editorRead (r);
    std::printf ("  oversize: rect %dx%d\n", r.r.w, r.r.h);
    CHECK (r.r.w < 1000 && r.r.h < 800, "size held to the plugin's limits");
    // hide (park): window hidden, plugin keeps running
    n = slot.editorPublish (desired (kEdHide, kModeHidden, 300, 200, 0, 0));
    CHECK (waitAck (slot, n, r) && r.state == kEdStateHidden, "parked");
    CHECK (h == nullptr || ! IsWindowVisible (h), "parked: window hidden");
    // malformed commands: refused, counted, nothing changes, host alive
    const uint32_t ref0 = r.refused;
    n = slot.editorPublishRaw (99, kModeShown, 0, 0, 0, 0, 0);
    CHECK (waitAck (slot, n, r) && r.ackStatus == kAckRefused && r.state == kEdStateHidden, "unknown op refused");
    n = slot.editorPublishRaw (kEdShow, kModeShown, 0, 0, -5, 999999, 0);
    CHECK (waitAck (slot, n, r) && r.ackStatus == kAckRefused, "negative / huge size refused");
    n = slot.editorPublishRaw (kEdShow, kModeShown, 0, 0, 0, 0, 5000);
    CHECK (waitAck (slot, n, r) && r.ackStatus == kAckRefused && r.refused == ref0 + 3, "over-long title refused");
    CHECK (slot.editorPublish (desired (kEdShow, 7, 0, 0, 0, 0)) == 0, "service refuses an invalid command before writing it");
    CHECK (slot.poll (2000, false) == HostState::Ready, "host still running after malformed commands");
    // show again, then close
    n = slot.editorPublish (desired (kEdShow, kModeShown, 160, 160, 0, 0, L"Mirage Stub Gain"));
    CHECK (waitAck (slot, n, r) && r.state == kEdStateShown, "shown again");
    {
        HWND h2 = editorWindowOf (slot.pid());
        CHECK (h2 != nullptr && GetForegroundWindow() != h2, "re-shown (no activate) without taking the focus");
        // An explicit user Show (activate = 1) asks for the foreground. Let the host take it if this process may give it;
        // the OS foreground lock can still refuse it (test run from a background console): reported, not failed.
        AllowSetForegroundWindow (slot.pid());
        EditorDesired a = desired (kEdShow, kModeShown, 160, 160, 0, 0, L"Mirage Stub Gain");
        a.activate = 1;
        n = slot.editorPublish (a);
        CHECK (waitAck (slot, n, r) && r.ackStatus == kAckApplied && r.state == kEdStateShown, "activating show acknowledged");
        bool front = false;
        for (int i = 0; i < 50 && ! front; ++i) { front = h2 && GetForegroundWindow() == h2; if (! front) Sleep (10); }
        if (front) std::printf ("  activate: editor took the foreground\n");
        else std::printf ("  activate: foreground refused by the OS foreground lock (foreground is not this test's window) - reported, not failed\n");
        CHECK (h2 && IsWindowVisible (h2), "activating show keeps the editor visible");
    }
    n = slot.editorPublish (desired (kEdClose, kModeClosed, 0, 0, 0, 0));
    CHECK (waitAck (slot, n, r) && r.state == kEdStateClosed && r.reason == kEdReasonCommand, "closed by command");
    Sleep (100);
    CHECK (editorWindowOf (slot.pid()) == nullptr, "no editor window left");
    // reopen + close-and-wait (the lock path's first step)
    n = slot.editorPublish (desired (kEdShow, kModeShown, 180, 180, 0, 0));
    CHECK (waitAck (slot, n, r) && r.state == kEdStateShown, "reopened");
    CHECK (slot.editorCloseAndWait (2000), "close-and-wait confirmed by the host");
    CHECK (editorWindowOf (slot.pid()) == nullptr, "closed before returning");
    stop = true; proc.join();
    std::printf ("  processing during editor work: %llu exact blocks, %llu wrong\n", (unsigned long long) good.load(), (unsigned long long) bad.load());
    CHECK (good.load() > 100 && bad.load() == 0, "stub output exact while the editor opened, moved, hid and closed");
    CHECK (slot.editorFaults == 0, "no editor protocol faults");
    slot.stop();
}

// DAW-E5a cp2: the service relay (SlotRunner). Lock/quit destroys the editor window BEFORE the host is killed; a host
// death is reported as closed/host-ended by the service; the restarted host has no editor.
// Events taken from the runner but not matched yet stay here for the next wait (takeEditorEvents drains the queue, so a
// matcher that dropped the rest could lose the very event a later wait needs). Cleared when a new runner starts.
static std::vector<EditorEvent> pendingEditorEvents;
static bool waitEditorEvent (SlotRunner& run, const char* kind, const char* reasonOrState, EditorEvent& got, int ms = 5000)
{
    const int64_t until = nowMs() + ms;
    while (true)
    {
        for (auto& e : run.takeEditorEvents()) pendingEditorEvents.push_back (std::move (e));
        for (size_t i = 0; i < pendingEditorEvents.size(); ++i)
        {
            const EditorEvent& e = pendingEditorEvents[i];
            if (e.kind == kind && (e.reason == reasonOrState || e.state == reasonOrState))
            {
                got = e;
                pendingEditorEvents.erase (pendingEditorEvents.begin() + (std::ptrdiff_t) i);
                return true;
            }
        }
        if (nowMs() >= until) return false;
        Sleep (10);
    }
}
static bool waitReady (SlotRunner& run, int ms = 15000)
{
    pendingEditorEvents.clear();
    const int64_t until = nowMs() + ms;
    while (nowMs() < until) { if (run.readyNow()) return true; Sleep (10); }
    return false;
}

static void testEditorRelay (const std::wstring& stub)
{
    std::printf ("plugin editor relay (DAW-E5a cp2): lock closes the window before the host is killed; host death -> closed/host-ended\n");
    {
        SlotRunner run ("t1", 0, 1, launchFor (stub, false), INVALID_HANDLE_VALUE);
        run.reconfigure (cfg());
        CHECK (waitReady (run), "slot ready");
        CHECK (run.editorCommand (kEdShow, { 200, 200, 0, 0 }, u"Stub - t1", false).empty(), "show accepted");
        EditorEvent ev;
        CHECK (waitEditorEvent (run, "bounds", "shown", ev), "event bounds/shown");
        std::printf ("  shown: %d,%d %dx%d resizable %d\n", ev.rect.x, ev.rect.y, ev.rect.w, ev.rect.h, (int) ev.resizable);
        CHECK (ev.rect.x == 200 && ev.rect.y == 200 && ev.resizable, "bounds event carries the rect");
        CHECK (! run.editorCommand (kEdMove, { 0, 0, 99999, 0 }, u"", false).empty(), "invalid bounds refused by the relay");
        CHECK (run.editorCommand (kEdHide, {}, u"", false).empty(), "hide accepted");
        CHECK (waitEditorEvent (run, "bounds", "hidden", ev), "event bounds/hidden");
        CHECK (run.editorCommand (kEdShow, { 220, 220, 0, 0 }, u"Stub - t1", false).empty(), "show again");
        CHECK (waitEditorEvent (run, "bounds", "shown", ev), "shown again");
        // Lock: watch the window and the process from another thread while the runner quits.
        const DWORD pid = run.host.pid();
        HANDLE ph = OpenProcess (SYNCHRONIZE, FALSE, pid);
        std::atomic<bool> watch { true }, goneWhileAlive { false }, sawWindow { false };
        std::thread w ([&] {
            while (watch)
            {
                const bool alive = ph && WaitForSingleObject (ph, 0) == WAIT_TIMEOUT;
                const bool win = editorWindowOf (pid) != nullptr;
                if (win) sawWindow = true;
                if (sawWindow && ! win && alive) goneWhileAlive = true;
                if (! alive) break;
                Sleep (1);
            }
        });
        Sleep (50);
        run.quit();
        const int64_t until = nowMs() + 5000;
        while (! run.finished() && nowMs() < until) Sleep (5);
        watch = false; w.join();
        CHECK (run.finished(), "runner stopped");
        CHECK (ph && WaitForSingleObject (ph, 2000) == WAIT_OBJECT_0, "host process ended");
        if (ph) CloseHandle (ph);
        CHECK (sawWindow && goneWhileAlive, "editor window destroyed while the host was still alive (window first, then kill)");
        CHECK (waitEditorEvent (run, "closed", "stopped", ev, 5000), "event closed/stopped (confirmed by the host)");
    }
    {
        SlotRunner run ("t2", 1, 2, launchFor (stub, false), INVALID_HANDLE_VALUE);
        run.reconfigure (cfg());
        CHECK (waitReady (run), "slot ready");
        EditorEvent ev;
        CHECK (run.editorCommand (kEdShow, { 240, 240, 0, 0 }, u"Stub - t2", false).empty(), "show accepted");
        CHECK (waitEditorEvent (run, "bounds", "shown", ev), "shown");
        const DWORD oldPid = run.host.pid();
        run.killHost();
        CHECK (waitEditorEvent (run, "closed", "host-ended", ev, 5000), "host death: closed/host-ended from the service");
        const int64_t until = nowMs() + 15000;
        while (run.host.pid() == oldPid && nowMs() < until) Sleep (20);
        CHECK (waitReady (run), "restarted host ready");
        CHECK (run.host.pid() != oldPid && editorWindowOf (run.host.pid()) == nullptr, "restarted host has no editor window");
        CHECK (run.editorCommand (kEdShow, { 260, 260, 0, 0 }, u"Stub - t2", false).empty(), "show after restart accepted");
        CHECK (waitEditorEvent (run, "bounds", "shown", ev), "editor shown again on the restarted host");
        run.quit();
    }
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

// DAW-E3b: the test-only stub instrument (0.25 while a note is held, sample-exact at the MIDI offsets, no input bus).
static MidiEvt noteEv (uint32_t offset, bool on) { MidiEvt e {}; e.offset = offset; e.data[0] = on ? 0x90 : 0x80; e.data[1] = 60; e.data[2] = on ? 100 : 0; e.data[3] = 3; return e; }
// expected output of a block where the held state flips at `k` (from `before` to `after`)
static bool stepEq (const Blk& b, uint32_t k, bool before, bool after)
{
    for (int c = 0; c < 2; ++c) for (uint32_t i = 0; i < kFrames; ++i) if (b.ch[c][i] != ((i < k ? before : after) ? 0.25f : 0.0f)) return false;
    return true;
}
static void zero (Blk& b) { for (int c = 0; c < 2; ++c) std::fill (b.ch[c].begin(), b.ch[c].end(), 0.0f); }

static void testInstrument (const std::wstring& inst)
{
    std::printf ("instrument (kind i): stub instrument, MIDI offsets sample-exact, cap counted, one block latency, crash\n");
    HostConfig c = cfg(); c.instrument = true; c.maxMidi = 4;
    { // lockstep: note-on at 100 in block 0, note-off at 50 in block 2, output of the block itself
        HostedSlot slot;
        CHECK (slot.configure (c, launchFor (inst, false)), "configure instrument");
        const HostState s = slot.start();
        std::printf ("  lockstep start: %s %ls\n", hostStateName (s), slot.lastError.c_str());
        CHECK (s == HostState::Ready, "instrument host ready (no input bus)");
        if (s != HostState::Ready) return;
        Blk b; bool ok = true;
        const MidiEvt on = noteEv (100, true), off = noteEv (50, false);
        zero (b); ok = ok && slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000, &on, 1) && stepEq (b, 100, false, true);
        zero (b); ok = ok && slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000) && stepEq (b, 0, true, true);
        zero (b); ok = ok && slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000, &off, 1) && stepEq (b, 50, true, false);
        zero (b); ok = ok && slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000) && stepEq (b, 0, false, false);
        CHECK (ok, "lockstep: note-on at 100 -> 0.25 from sample 100, note-off at 50 -> 0 from sample 50");
        // cap: 6 events into a 4-event block -> 2 dropped and counted; the 4 kept are on/off/on/off at 10/20/30/40
        MidiEvt six[6] = { noteEv (10, true), noteEv (20, false), noteEv (30, true), noteEv (40, false), noteEv (60, true), noteEv (70, true) };
        zero (b);
        const bool sent = slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000, six, 6);
        bool pattern = sent;
        for (uint32_t i = 0; i < kFrames && pattern; ++i) { const bool held = (i >= 10 && i < 20) || (i >= 30 && i < 40); pattern = b.ch[0][i] == (held ? 0.25f : 0.0f); }
        CHECK (pattern && slot.client.counters.midiDropped.load() == 2, "MIDI over the cap dropped and counted (2), the rest exact");
        // an offset past the block is clamped into it (last sample)
        const MidiEvt late = noteEv (9999, true);
        zero (b); CHECK (slot.client.processLockstep (b.p, (int) kFrames, [] { Sleep (0); }, 200000, &late, 1) && stepEq (b, kFrames - 1, false, true), "offset clamped into the block");
        slot.stop();
    }
    { // real time: note-on at k in even blocks, note-off at k in odd blocks; output of block j arrives one block later
        HostedSlot slot;
        slot.configure (c, launchFor (inst, false));
        CHECK (slot.start() == HostState::Ready, "instrument host ready (real time)");
        constexpr uint32_t k = 77;
        uint64_t exact = 0, silent = 0, other = 0, total = 0;
        Blk b;
        for (uint64_t j = 0; j < 300; ++j)
        {
            zero (b);
            const MidiEvt e = noteEv (k, (j % 2) == 0);
            slot.client.process (b.p, (int) kFrames, &e, 1);
            if (j > 0)
            {
                ++total;
                const bool prevEven = ((j - 1) % 2) == 0; // output now = the host's result for block j-1
                if (stepEq (b, k, ! prevEven, prevEven)) ++exact;
                else if (stepEq (b, 0, false, false)) ++silent;
                else ++other;
            }
            Sleep (5);
        }
        std::printf ("  real time: blocks %llu exact %llu silent(late) %llu other %llu late %llu\n", (unsigned long long) total, (unsigned long long) exact, (unsigned long long) silent, (unsigned long long) other, (unsigned long long) slot.client.counters.hostLate.load());
        CHECK (exact * 10 >= total * 8, "at least 80% of blocks: note edge exactly at sample k of the next block (one block latency)");
        CHECK (slot.client.latencySamples() == kFrames, "handoff latency = one block");
        // crash: the dry path of an instrument is silence
        const DWORD deadPid = slot.pid();
        slot.kill();
        // kill() is an asynchronous TerminateProcess: wait on the process itself, never a fixed sleep, so poll() always sees a dead host.
        CHECK (waitPidExit (deadPid, 10000), "killed instrument host process ended");
        uint64_t quiet = 0;
        // the first block after the kill may still carry the host's real answer for the last block it finished
        for (int j = 0; j < 20; ++j) { zero (b); const MidiEvt e = noteEv (0, true); slot.client.process (b.p, (int) kFrames, &e, 1); if (j > 0 && stepEq (b, 0, false, false)) ++quiet; }
        CHECK (quiet == 19, "dead instrument host: silence (never stale data)");
        const HostState after = slot.poll (2000, true);
        if (! (slot.crashes == 1 && after == HostState::Ready)) std::printf ("  instrument crash: crashes %u, state %s\n", slot.crashes, hostStateName (after));
        CHECK (slot.crashes == 1 && after == HostState::Ready, "instrument crash detected, host restarted");
        slot.stop();
    }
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

// ---- DAW-E3c: which object does the LPAC refuse? A copy of this test exe runs ONE operation inside the container and
// exits with its Win32 error (0 = ok). No pipes, no handles: the exit code is the whole answer.
static int lpacProbeChild (const std::wstring& mode, const std::wstring& arg)
{
    SetErrorMode (SEM_FAILCRITICALERRORS | SEM_NOGPFAULTERRORBOX | SEM_NOOPENFILEERRORBOX);
    auto rc = [] (bool ok) { if (ok) return 0; const DWORD e = GetLastError(); return (int) (e ? e : 0xFFFF); };
    if (mode == L"read" || mode == L"readx" || mode == L"section")
    {
        const DWORD acc = mode == L"read" ? GENERIC_READ : GENERIC_READ | GENERIC_EXECUTE;
        HANDLE h = CreateFileW (arg.c_str(), acc, FILE_SHARE_READ, nullptr, OPEN_EXISTING, 0, nullptr);
        if (h == INVALID_HANDLE_VALUE) return rc (false);
        if (mode != L"section") { CloseHandle (h); return 0; }
        HANDLE s = CreateFileMappingW (h, nullptr, PAGE_EXECUTE_READ | SEC_IMAGE, 0, 0, nullptr);
        const int r = rc (s != nullptr);
        if (s) CloseHandle (s);
        CloseHandle (h);
        return r;
    }
    if (mode == L"datafile") { HMODULE m = LoadLibraryExW (arg.c_str(), nullptr, LOAD_LIBRARY_AS_DATAFILE); const int r = rc (m != nullptr); if (m) FreeLibrary (m); return r; }
    if (mode == L"imageres") { HMODULE m = LoadLibraryExW (arg.c_str(), nullptr, LOAD_LIBRARY_AS_IMAGE_RESOURCE); const int r = rc (m != nullptr); if (m) FreeLibrary (m); return r; }
    if (mode == L"load") { HMODULE m = LoadLibraryExW (arg.c_str(), nullptr, LOAD_LIBRARY_SEARCH_DEFAULT_DIRS | LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR); return rc (m != nullptr); }
    if (mode == L"loadname") { HMODULE m = LoadLibraryExW (arg.c_str(), nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32); return rc (m != nullptr); }
    if (mode == L"actctx")
    {
        ACTCTXW a {}; a.cbSize = sizeof a; a.dwFlags = ACTCTX_FLAG_RESOURCE_NAME_VALID; a.lpSource = arg.c_str(); a.lpResourceName = MAKEINTRESOURCEW (2);
        HANDLE c = CreateActCtxW (&a);
        if (c == INVALID_HANDLE_VALUE) return rc (false);
        ReleaseActCtx (c); return 0;
    }
    if (mode == L"actctxfile")
    {
        ACTCTXW a {}; a.cbSize = sizeof a; a.lpSource = arg.c_str();
        HANDLE c = CreateActCtxW (&a);
        if (c == INVALID_HANDLE_VALUE) return rc (false);
        ReleaseActCtx (c); return 0;
    }
    if (mode == L"reg" || mode == L"regcu" || mode == L"regwrite" || mode == L"regcuwrite")
    {
        HKEY k = nullptr;
        const bool cu = mode == L"regcu" || mode == L"regcuwrite", write = mode == L"regwrite" || mode == L"regcuwrite";
        const LSTATUS s = RegOpenKeyExW (cu ? HKEY_CURRENT_USER : HKEY_LOCAL_MACHINE, arg.c_str(), 0, write ? KEY_SET_VALUE | KEY_CREATE_SUB_KEY : KEY_READ, &k);
        if (k) RegCloseKey (k);
        return (int) s;
    }
    if (mode == L"socket")
    {
        WSADATA w; if (WSAStartup (MAKEWORD (2, 2), &w) != 0) return 0xFFFD;
        SOCKET s = socket (AF_INET, SOCK_STREAM, IPPROTO_TCP);
        const int r = s == INVALID_SOCKET ? (int) WSAGetLastError() : 0;
        if (s != INVALID_SOCKET) closesocket (s);
        WSACleanup();
        return r;
    }
    if (mode == L"dir") { WIN32_FIND_DATAW fd; HANDLE h = FindFirstFileW ((arg + L"\\*").c_str(), &fd); if (h == INVALID_HANDLE_VALUE) return rc (false); FindClose (h); return 0; }
    if (mode == L"attr") return rc (GetFileAttributesW (arg.c_str()) != INVALID_FILE_ATTRIBUTES);
    return 0xFFFE;
}

static DWORD probeInContainer (const std::wstring& self, const std::wstring& mode, const std::wstring& arg, bool lpac, DWORD64 mit, bool registryRead = false)
{
    mmsb::LaunchRequest r;
    if (registryRead) r.lpacCapabilities = { L"registryRead" };
    r.exePath = self;
    r.commandLine = L"\"" + self + L"\" --lpac-probe " + mode + L" \"" + arg + L"\"";
    r.sandboxed = true; r.containerName = L"MontageMirage.PluginHostTest"; r.lessPrivileged = lpac; r.mitigations = mit; r.memoryLimitMb = 512;
    mmsb::Launched l; std::wstring err;
    if (! mmsb::launch (r, l, err)) { std::printf ("    launch refused: %ls\n", err.c_str()); return 0xFFFFFFFF; }
    DWORD code = 0xFFFFFFFE;
    if (WaitForSingleObject (l.process, 10000) == WAIT_OBJECT_0) GetExitCodeProcess (l.process, &code);
    mmsb::closeLaunched (l);
    return code;
}

// Names of the DLLs a PE file imports (read from the file; no load).
static std::vector<std::string> peImports (const std::wstring& file)
{
    std::vector<std::string> out;
    HANDLE h = CreateFileW (file.c_str(), GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, 0, nullptr);
    if (h == INVALID_HANDLE_VALUE) return out;
    LARGE_INTEGER sz {}; GetFileSizeEx (h, &sz);
    std::vector<uint8_t> b ((size_t) sz.QuadPart); DWORD got = 0;
    ReadFile (h, b.data(), (DWORD) b.size(), &got, nullptr); CloseHandle (h);
    if (got < sizeof (IMAGE_DOS_HEADER)) return out;
    auto* dos = (IMAGE_DOS_HEADER*) b.data();
    if ((size_t) dos->e_lfanew + sizeof (IMAGE_NT_HEADERS64) > b.size()) return out;
    auto* nt = (IMAGE_NT_HEADERS64*) (b.data() + dos->e_lfanew);
    if (nt->OptionalHeader.Magic != IMAGE_NT_OPTIONAL_HDR64_MAGIC) return out;
    auto* sec = IMAGE_FIRST_SECTION (nt);
    auto off = [&] (DWORD rva) -> size_t { for (int i = 0; i < nt->FileHeader.NumberOfSections; ++i)
        if (rva >= sec[i].VirtualAddress && rva < sec[i].VirtualAddress + std::max (sec[i].Misc.VirtualSize, sec[i].SizeOfRawData))
            return (size_t) (rva - sec[i].VirtualAddress + sec[i].PointerToRawData);
        return (size_t) -1; };
    const auto& dir = nt->OptionalHeader.DataDirectory[IMAGE_DIRECTORY_ENTRY_IMPORT];
    size_t o = off (dir.VirtualAddress);
    for (; o != (size_t) -1 && o + sizeof (IMAGE_IMPORT_DESCRIPTOR) <= b.size(); o += sizeof (IMAGE_IMPORT_DESCRIPTOR))
    {
        auto* d = (IMAGE_IMPORT_DESCRIPTOR*) (b.data() + o);
        if (d->Name == 0) break;
        const size_t n = off (d->Name);
        if (n == (size_t) -1 || n >= b.size()) break;
        out.emplace_back ((const char*) b.data() + n, strnlen ((const char*) b.data() + n, b.size() - n));
    }
    return out;
}

// The ACEs on a file that matter to a container: its package SID, ALL APPLICATION PACKAGES (S-1-15-2-1), ALL RESTRICTED
// APPLICATION PACKAGES (S-1-15-2-2).
static std::string containerAces (const std::wstring& file, PSID pkg)
{
    PACL dacl = nullptr; PSECURITY_DESCRIPTOR sd = nullptr;
    if (GetNamedSecurityInfoW (file.c_str(), SE_FILE_OBJECT, DACL_SECURITY_INFORMATION, nullptr, nullptr, &dacl, nullptr, &sd) != ERROR_SUCCESS) return "acl unreadable";
    std::string s;
    for (DWORD i = 0; dacl && i < dacl->AceCount; ++i)
    {
        ACE_HEADER* a = nullptr; if (! GetAce (dacl, i, (void**) &a) || a->AceType != ACCESS_ALLOWED_ACE_TYPE) continue;
        auto* al = (ACCESS_ALLOWED_ACE*) a; PSID sid = &al->SidStart;
        LPWSTR str = nullptr; if (! ConvertSidToStringSidW (sid, &str)) continue;
        const std::wstring w = str; LocalFree (str);
        const char* who = (pkg && EqualSid (sid, pkg)) ? "package" : w == L"S-1-15-2-1" ? "ALL_APP_PACKAGES" : w == L"S-1-15-2-2" ? "ALL_RESTRICTED_APP_PACKAGES" : nullptr;
        if (! who) continue;
        char b[96]; std::snprintf (b, sizeof b, "%s%s:%08lX%s", s.empty() ? "" : " ", who, (unsigned long) al->Mask, (a->AceFlags & INHERITED_ACE) ? "(inh)" : "");
        s += b;
    }
    LocalFree (sd);
    return s.empty() ? "none" : s;
}

static void diagnoseLpac (const std::wstring& stage, const std::wstring& stagedPlugin)
{
    std::printf ("LPAC diagnosis (DAW-E3c): one operation per container launch, Win32 error per candidate (0 = ok)\n");
    wchar_t self[MAX_PATH]; GetModuleFileNameW (nullptr, self, MAX_PATH);
    const std::wstring stagedSelf = stage + L"\\mm-plugin-host-test.exe";
    if (! CopyFileW (self, stagedSelf.c_str(), FALSE)) { std::printf ("  copy of the test exe failed\n"); return; }
    std::wstring err; PSID pkg = mmsb::containerSid (L"MontageMirage.PluginHostTest", err);
    std::wstring dll = stagedPlugin;
    if (GetFileAttributesW (dll.c_str()) & FILE_ATTRIBUTE_DIRECTORY) { const std::wstring n = dll.substr (dll.find_last_of (L'\\')); dll += L"\\Contents\\x86_64-win" + n; }
    std::printf ("  staged dll ACEs: %s\n", containerAces (dll, pkg).c_str());
    std::printf ("  stage dir ACEs:  %s\n", containerAces (stage, pkg).c_str());
    const DWORD64 mit = mmsb::LaunchRequest{}.mitigations;
    struct C { const wchar_t* mode; std::wstring arg; } cands[] = {
        { L"attr", stage }, { L"dir", stage }, { L"read", stagedSelf }, { L"read", dll }, { L"readx", dll }, { L"section", dll },
        { L"datafile", dll }, { L"imageres", dll }, { L"actctx", dll }, { L"load", dll } };
    if (HMODULE m = LoadLibraryExW (dll.c_str(), nullptr, LOAD_LIBRARY_AS_DATAFILE))
    {
        if (HRSRC r = FindResourceW (m, MAKEINTRESOURCEW (2), RT_MANIFEST))
        {
            const DWORD n = SizeofResource (m, r); const char* p = (const char*) LockResource (LoadResource (m, r));
            std::string t = p ? std::string (p, n) : std::string(); for (auto& ch : t) if (ch == '\r' || ch == '\n') ch = ' ';
            std::printf ("  dll manifest (resource 2, %lu bytes): %s\n", (unsigned long) n, t.c_str());
        }
        else std::printf ("  dll manifest: none (no RT_MANIFEST resource 2)\n");
        FreeLibrary (m);
    }
    // Activation-context pieces: a manifest without dependencies, one with only the Common-Controls v6 dependency, the
    // WinSxS store and the SideBySide registry keys the activation-context generator reads.
    auto writeText = [] (const std::wstring& p, const std::string& t) { HANDLE h = CreateFileW (p.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_ALWAYS, 0, nullptr);
        if (h == INVALID_HANDLE_VALUE) return; DWORD w = 0; WriteFile (h, t.data(), (DWORD) t.size(), &w, nullptr); CloseHandle (h); };
    const std::string head = "<?xml version='1.0' encoding='UTF-8' standalone='yes'?><assembly xmlns='urn:schemas-microsoft-com:asm.v1' manifestVersion='1.0'>";
    writeText (stage + L"\\nodep.manifest", head + "<trustInfo xmlns='urn:schemas-microsoft-com:asm.v3'><security><requestedPrivileges><requestedExecutionLevel level='asInvoker' uiAccess='false'/></requestedPrivileges></security></trustInfo></assembly>");
    writeText (stage + L"\\comctl.manifest", head + "<dependency><dependentAssembly><assemblyIdentity type='Win32' name='Microsoft.Windows.Common-Controls' version='6.0.0.0' processorArchitecture='*' publicKeyToken='6595b64144ccf1df' language='*'/></dependentAssembly></dependency></assembly>");
    wchar_t win[MAX_PATH]; GetWindowsDirectoryW (win, MAX_PATH);
    const std::wstring sxs = std::wstring (win) + L"\\WinSxS", man = sxs + L"\\Manifests";
    std::wstring comctlMan;
    { WIN32_FIND_DATAW fd; HANDLE h = FindFirstFileW ((man + L"\\amd64_microsoft.windows.common-controls_6595b64144ccf1df_6.0.*.manifest").c_str(), &fd);
      if (h != INVALID_HANDLE_VALUE) { comctlMan = man + L"\\" + fd.cFileName; FindClose (h); } }
    std::printf ("  WinSxS ACEs: %s | Manifests ACEs: %s | comctl v6 manifest ACEs: %s\n", containerAces (sxs, nullptr).c_str(), containerAces (man, nullptr).c_str(),
                 comctlMan.empty() ? "(not found)" : containerAces (comctlMan, nullptr).c_str());
    struct C2 { const wchar_t* mode; std::wstring arg; } sx[] = {
        { L"actctxfile", stage + L"\\nodep.manifest" }, { L"actctxfile", stage + L"\\comctl.manifest" }, { L"dir", sxs }, { L"dir", man }, { L"read", comctlMan },
        { L"reg", L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\SideBySide" }, { L"reg", L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\SideBySide\\Winners" },
        { L"reg", L"SYSTEM\\CurrentControlSet\\Control\\SideBySide" } };
    for (const auto& c : sx)
        std::printf ("  %-10ls lpac+mit %5lu  lpac+mit+registryRead %5lu  appcontainer %5lu  %ls\n", c.mode, (unsigned long) probeInContainer (stagedSelf, c.mode, c.arg, true, mit),
                     (unsigned long) probeInContainer (stagedSelf, c.mode, c.arg, true, mit, true), (unsigned long) probeInContainer (stagedSelf, c.mode, c.arg, false, mit), c.arg.c_str());
    for (const auto& c : cands)
        std::printf ("  %-9ls lpac+mit %5lu  lpac %5lu  lpac+mit+registryRead %5lu  appcontainer %5lu  %ls\n", c.mode, (unsigned long) probeInContainer (stagedSelf, c.mode, c.arg, true, mit),
                     (unsigned long) probeInContainer (stagedSelf, c.mode, c.arg, true, 0), (unsigned long) probeInContainer (stagedSelf, c.mode, c.arg, true, mit, true),
                     (unsigned long) probeInContainer (stagedSelf, c.mode, c.arg, false, mit), c.arg.c_str());
    // which HKLM keys registryRead opens that matter beyond SideBySide (disclosure surface, threat model)
    struct C3 { const wchar_t* key; } wide[] = { { L"SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion" }, { L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall" },
        { L"SYSTEM\\CurrentControlSet\\Services" }, { L"SAM" }, { L"SECURITY" }, { L"SOFTWARE\\Policies" } };
    for (const auto& w : wide)
        std::printf ("  reg        lpac+mit %5lu  lpac+mit+registryRead %5lu  appcontainer %5lu  HKLM\\%ls\n", (unsigned long) probeInContainer (stagedSelf, L"reg", w.key, true, mit),
                     (unsigned long) probeInContainer (stagedSelf, L"reg", w.key, true, mit, true), (unsigned long) probeInContainer (stagedSelf, L"reg", w.key, false, mit), w.key);
    // what registryRead must NOT open: user-profile files (T1), HKCU, HKLM write
    struct C4 { const wchar_t* mode; std::wstring arg; } deny[] = { { L"read", std::wstring (self) }, { L"regcu", L"Software" },
        { L"regcu", L"Environment" }, { L"regcu", L"Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\RecentDocs" },
        { L"regcu", L"Software\\Microsoft\\Windows\\CurrentVersion\\Run" }, { L"regcu", L"Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\TypedPaths" },
        { L"regcu", L"Software\\Classes" }, { L"regwrite", L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\SideBySide" } };
    for (const auto& d : deny)
        std::printf ("  %-10ls lpac+mit %5lu  lpac+mit+registryRead %5lu  appcontainer %5lu  %ls\n", d.mode, (unsigned long) probeInContainer (stagedSelf, d.mode, d.arg, true, mit),
                     (unsigned long) probeInContainer (stagedSelf, d.mode, d.arg, true, mit, true), (unsigned long) probeInContainer (stagedSelf, d.mode, d.arg, false, mit), d.arg.c_str());
    wchar_t sys[MAX_PATH]; GetSystemDirectoryW (sys, MAX_PATH);
    for (const auto& imp : peImports (dll))
    {
        const std::wstring name (imp.begin(), imp.end());
        const std::wstring sysPath = std::wstring (sys) + L"\\" + name;
        const DWORD e = probeInContainer (stagedSelf, L"loadname", name, true, mit);
        std::printf ("  import %-28s load %5lu  system32 ACEs: %s\n", imp.c_str(), (unsigned long) e,
                     GetFileAttributesW (sysPath.c_str()) == INVALID_FILE_ATTRIBUTES ? "(not in system32)" : containerAces (sysPath, nullptr).c_str());
    }
    if (pkg) FreeSid (pkg);
    DeleteFileW (stagedSelf.c_str());
}

// DAW-E3c (threat model 5.3): the launcher's named-capability rules, and what LPAC + registryRead still refuses.
static void testLpacCapability (const std::wstring& stage, const std::wstring& stagedPlugin)
{
    std::printf ("LPAC + registryRead: launcher refusals, plugin load, still refused (file, HKCU Run, registry writes, socket)\n");
    auto refused = [] (void (*edit) (mmsb::LaunchRequest&), const char* what) {
        mmsb::LaunchRequest r; r.exePath = exeDir() + L"\\mm-plugin-host-test.exe"; r.commandLine = L"\"" + r.exePath + L"\"";
        r.containerName = L"MontageMirage.PluginHostTest"; r.lpacCapabilities = { L"registryRead" }; edit (r);
        mmsb::Launched l; std::wstring err;
        const bool ok = mmsb::launch (r, l, err);
        if (ok) { TerminateProcess (l.process, 0); mmsb::closeLaunched (l); }
        std::printf ("  refused %-34s %ls\n", what, err.c_str());
        CHECK (! ok, what);
    };
    refused ([] (mmsb::LaunchRequest& r) { r.lpacCapabilities = { L"internetClient" }; }, "capability not on the allow-list");
    refused ([] (mmsb::LaunchRequest& r) { r.lpacCapabilities = { L"lpacCom" }; }, "lpacCom not on the allow-list");
    refused ([] (mmsb::LaunchRequest& r) { r.lpacCapabilities = { L"registryRead", L"registryRead" }; }, "same capability twice");
    refused ([] (mmsb::LaunchRequest& r) { r.lpacCapabilities = { L"registryRead", L"registryRead", L"registryRead" }; }, "more than 2 capabilities");
    refused ([] (mmsb::LaunchRequest& r) { r.lessPrivileged = false; }, "named capability on a plain AppContainer");
    refused ([] (mmsb::LaunchRequest& r) { r.sandboxed = false; }, "named capability on a Trusted launch");

    wchar_t self[MAX_PATH]; GetModuleFileNameW (nullptr, self, MAX_PATH);
    const std::wstring stagedSelf = stage + L"\\mm-plugin-host-test.exe";
    CHECK (CopyFileW (self, stagedSelf.c_str(), FALSE) != 0, "staged probe copy");
    std::wstring dll = stagedPlugin;
    if (GetFileAttributesW (dll.c_str()) & FILE_ATTRIBUTE_DIRECTORY) { const std::wstring n = dll.substr (dll.find_last_of (L'\\')); dll += L"\\Contents\\x86_64-win" + n; }
    const DWORD64 mit = mmsb::LaunchRequest{}.mitigations;
    const DWORD without = probeInContainer (stagedSelf, L"load", dll, true, mit), with = probeInContainer (stagedSelf, L"load", dll, true, mit, true);
    std::printf ("  staged plugin LoadLibrary: LPAC %lu, LPAC + registryRead %lu\n", (unsigned long) without, (unsigned long) with);
    CHECK (with == 0, "LPAC + registryRead: the plugin module loads");
    struct D { const wchar_t* mode; std::wstring arg; const char* what; } deny[] = {
        { L"read", std::wstring (self), "user-profile file read refused (T1)" },
        { L"regcu", L"Software\\Microsoft\\Windows\\CurrentVersion\\Run", "HKCU Run read refused" },
        { L"regwrite", L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\SideBySide", "HKLM write refused" },
        { L"regcuwrite", L"Software", "HKCU write refused" },
        { L"socket", L"-", "socket refused (T3)" } };
    for (const auto& d : deny)
    {
        const DWORD e = probeInContainer (stagedSelf, d.mode, d.arg, true, mit, true);
        std::printf ("  %-10ls -> %lu  %s\n", d.mode, (unsigned long) e, d.what);
        CHECK (e != 0 && e < 0xFFFFFFFE, d.what);
    }
    DeleteFileW (stagedSelf.c_str());
}

// MX5d: the gain reduction a hosted plugin reports. The stub (-6 dB through a read-only "Gain Reduction" parameter) yields -6;
// a plugin without one (the gain stub) yields "none"; a bypassed insert yields 0. The GR stub sits beside the gain stub.
static void testGainReduction (const std::wstring& gainStub)
{
    std::printf ("plugin-reported gain reduction (MX5d)\n");
    std::wstring grStub = gainStub;
    auto swap = [&] (const std::wstring& a, const std::wstring& b) { for (size_t p; (p = grStub.find (a)) != std::wstring::npos;) grStub.replace (p, a.size(), b); };
    swap (L"mm_host_stub_gain", L"mm_host_stub_gr");
    swap (L"MirageStubGain", L"MirageStubGr");
    if (GetFileAttributesW (grStub.c_str()) == INVALID_FILE_ATTRIBUTES) { std::printf ("  (GR stub not built: skipped)\n"); return; }
    {
        SlotRunner run ("gr1", 0, 1, launchFor (grStub, false), INVALID_HANDLE_VALUE);
        run.reconfigure (cfg());
        CHECK (waitReady (run), "GR stub ready");
        float got = 1.0f;
        const int64_t until = nowMs() + 5000;
        while (nowMs() < until) { const auto g = run.grDb(); if (g && *g != 0.0f) { got = *g; break; } Sleep (20); }
        std::printf ("  reported %.2f dB\n", (double) got);
        CHECK (std::fabs (got - -6.0f) < 0.011f, "the stub's -6 dB reaches the status value");
        run.host.client.userBypass.store (true);
        const auto b = run.grDb();
        CHECK (b && *b == 0.0f, "a bypassed insert reports 0, not the stale value");
        run.host.client.userBypass.store (false);
        run.quit();
        const int64_t end = nowMs() + 5000;
        while (! run.finished() && nowMs() < end) Sleep (5);
    }
    {
        SlotRunner run ("gr2", 0, 2, launchFor (gainStub, false), INVALID_HANDLE_VALUE);
        run.reconfigure (cfg());
        CHECK (waitReady (run), "gain stub ready");
        Sleep (500); // several runner passes
        CHECK (! run.grDb().has_value(), "a plugin with no gain-reduction parameter reports none (distinct from 0)");
        run.quit();
        const int64_t end = nowMs() + 5000;
        while (! run.finished() && nowMs() < end) Sleep (5);
    }
}

int wmain (int argc, wchar_t** argv)
{
    if (argc == 4 && std::wstring (argv[1]) == L"--lpac-probe") ExitProcess ((UINT) lpacProbeChild (argv[2], argv[3]));
    if (argc != 2 && argc != 3) { std::printf ("usage: mm-plugin-host-test <MirageStubGain.vst3> [MirageStubInstrument.vst3]\n"); return 2; }
    const std::wstring stub = argv[1];
    timeBeginPeriod (1); // ~5 ms "callback" pacing (a device callback is periodic; Sleep alone ticks at 15.6 ms)
    testRestartGuard();
    if (argc == 3) testInstrument (argv[2]);
    testRefusals (stub);
    testLockstep (stub);
    testState (stub);
    testEditor (stub);
    testEditorRelay (stub);
    testGainReduction (stub);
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
        // DAW-E3c: the loader needs HKLM SideBySide read for the plugin's manifest; the supervisor adds the registryRead
        // capability to every sandboxed host (threat model 5.3). MM_LPAC_DIAG=1 prints the full measurement table.
        wchar_t diag[8] = {};
        if (GetEnvironmentVariableW (L"MM_LPAC_DIAG", diag, 8) && diag[0] == L'1') diagnoseLpac (stage, stagedPlugin);
        testLpacCapability (stage, stagedPlugin);
        std::printf ("sandboxed (LPAC) launch: staged host + plugin\n");
        for (bool ui : { false, true })
        {
            HostedSlot d; HostLaunch l = launchFor (stagedPlugin, true, stagedHost); l.uiLimits = ui;
            d.configure (cfg(), l);
            const int64_t t0 = nowMs();
            const HostState s = d.start (10000);
            std::printf ("  ui limits %s: %s %ls (%lld ms)\n", ui ? "on" : "off", hostStateName (s), d.lastError.c_str(), (long long) (nowMs() - t0));
            CHECK (s == HostState::Ready, "sandboxed: plugin loads inside the LPAC");
            d.stop();
        }
        testRealtimeAndCrash (stagedPlugin, true, stagedHost);
    }
    mmsb::removeContainer (L"MontageMirage.PluginHostTest");
    removeTree (stage);

    std::printf (gFailed ? "FAILED: %d check(s)\n" : "ALL PASSED\n", gFailed);
    return gFailed ? 1 : 0;
}
