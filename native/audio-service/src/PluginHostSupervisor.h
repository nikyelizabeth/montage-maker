// DAW-E3 plugin-host supervision on the service side (docs/spec/2026-11-05-plugin-host-design.md sections 2, 3, 7, 12).
// Windows only, no JUCE, CONTROL THREAD ONLY (never the audio callback): creates the shared region and the wake-up event,
// launches mm-plugin-host.exe through the RH-2 launcher (src/Sandbox.h) with exactly those two handles inheritable,
// waits for the host to report ready, detects death and hangs, restarts with a NEW region (new generation) and retires
// old regions only after the audio thread has moved past them.
//
// Host manager parameters (AE-1 forward compatibility): every HostedSlot owns one host process for one plugin (the
// sandboxed default: one AppContainer per plugin id + binary hash cannot be shared). Grouping several plugins in one
// host (3566-DAW-E6b Grouped/Individual) adds a slot list per host on top of this; nothing here assumes a single host.
//
// The audio thread only touches HostedSlot::client (HandoffClient::process); the client's buffers are allocated once in
// configure(), before the slot is visible to the audio thread.
#pragma once

#include "PluginHandoff.h"
#include "Sandbox.h"

#include <chrono>
#include <cstdio>
#include <memory>
#include <string>
#include <vector>

namespace mmph
{
struct HostConfig
{
    uint32_t channels = 2, blockFrames = 512, slots = 4, maxMidi = 0;
    uint32_t rate = 48000;
    bool instrument = false;
};

struct HostLaunch
{
    std::wstring hostExe;         // mm-plugin-host.exe in a Mirage-owned folder
    std::wstring pluginPath;      // validated by main: in the scan cache, not quarantined (and staged, when sandboxed)
    std::wstring uid = L"-";      // scan record id, or "-" for the first class in the file
    bool sandboxed = true;
    std::wstring containerName;   // sandboxed only (policy.ts containerNameFor)
    uint64_t memoryLimitMb = 2048;
    bool uiLimits = true;         // sandboxed: job UI restrictions (on in production)
};

enum class HostState : uint32_t { Stopped = 0, Ready = 1, LoadFailed = 2, LayoutRefused = 3, BadRegion = 4, BadArgs = 5, LaunchFailed = 6, Timeout = 7, Crashed = 8, Hung = 9, Unavailable = 10 };

inline const char* hostStateName (HostState s)
{
    switch (s)
    {
        case HostState::Stopped: return "stopped";
        case HostState::Ready: return "ready";
        case HostState::LoadFailed: return "load-failed";
        case HostState::LayoutRefused: return "layout-refused";
        case HostState::BadRegion: return "bad-region";
        case HostState::BadArgs: return "bad-args";
        case HostState::LaunchFailed: return "launch-failed";
        case HostState::Timeout: return "timeout";
        case HostState::Crashed: return "crashed";
        case HostState::Hung: return "hung";
        case HostState::Unavailable: return "unavailable";
    }
    return "unknown";
}

// Crash-loop guard (design section 7): at most `maxRestarts` restarts inside `windowMs`; exponential backoff between them.
// Pure logic on a caller-supplied clock so it is unit-testable.
struct RestartGuard
{
    int maxRestarts = 3;
    int64_t windowMs = 60000, baseBackoffMs = 250, maxBackoffMs = 4000;
    int64_t times[16] = {};
    int count = 0;

    // Records a crash at `nowMs`; returns the delay before the restart, or -1 when the limit is reached (unavailable).
    int64_t onCrash (int64_t nowMs)
    {
        int recent = 0;
        for (int i = 0; i < count; ++i) if (nowMs - times[i] < windowMs) times[recent++] = times[i];
        count = recent;
        if (count >= maxRestarts || count >= 16) return -1;
        times[count++] = nowMs;
        int64_t d = baseBackoffMs;
        for (int i = 1; i < count; ++i) d = d * 2 > maxBackoffMs ? maxBackoffMs : d * 2;
        return d;
    }
    void reset() { count = 0; }
};

inline int64_t nowMs() { return std::chrono::duration_cast<std::chrono::milliseconds> (std::chrono::steady_clock::now().time_since_epoch()).count(); }

class HostedSlot
{
public:
    HandoffClient client;   // the audio thread calls client.process(); everything else here is control thread
    RestartGuard guard;
    HostState state = HostState::Stopped;
    std::wstring lastError;
    uint32_t restarts = 0;

    HostedSlot() = default;
    HostedSlot (const HostedSlot&) = delete;
    HostedSlot& operator= (const HostedSlot&) = delete;
    ~HostedSlot() { stop(); client.attach (nullptr, nullptr, nullptr); cur.reset(); retired.clear(); }

    // Once, before the slot is visible to the audio thread (allocates the client's buffers).
    bool configure (const HostConfig& c, const HostLaunch& l)
    {
        RegionLayout probe; probe.channels = c.channels; probe.blockFrames = c.blockFrames; probe.slots = c.slots; probe.maxMidi = c.maxMidi;
        if (! probe.compute() || c.rate < 8000 || c.rate > 192000) { state = HostState::BadArgs; return false; }
        if (l.pluginPath.find (L'"') != std::wstring::npos || l.hostExe.find (L'"') != std::wstring::npos) { state = HostState::BadArgs; return false; }
        if (l.uid.size() > 64) { state = HostState::BadArgs; return false; }
        for (wchar_t ch : l.uid) if (! (iswalnum (ch) || ch == L'-')) { state = HostState::BadArgs; return false; }
        cfg = c; launchSpec = l;
        client.prepare (c.channels, c.blockFrames, c.instrument);
        return true;
    }

    // Starts (or restarts) the host with a fresh region of a new generation and waits until it reports a state.
    HostState start (DWORD readyTimeoutMs = 15000)
    {
        stopProcess();
        auto r = std::make_unique<Region>();
        r->view.lay.channels = cfg.channels; r->view.lay.blockFrames = cfg.blockFrames; r->view.lay.slots = cfg.slots;
        r->view.lay.maxMidi = cfg.maxMidi; r->view.lay.generation = nextGeneration();
        if (! r->view.lay.compute()) return fail (HostState::BadArgs, L"region layout");
        SECURITY_ATTRIBUTES sa { sizeof sa, nullptr, TRUE }; // unnamed objects: reachable only through these handles
        const uint64_t total = r->view.lay.total;
        r->map = CreateFileMappingW (INVALID_HANDLE_VALUE, &sa, PAGE_READWRITE, (DWORD) (total >> 32), (DWORD) total, nullptr);
        if (! r->map) return fail (HostState::LaunchFailed, mmsb::lastErr (L"CreateFileMapping"));
        r->view.base = static_cast<uint8_t*> (MapViewOfFile (r->map, FILE_MAP_READ | FILE_MAP_WRITE, 0, 0, (SIZE_T) total));
        if (! r->view.base) return fail (HostState::LaunchFailed, mmsb::lastErr (L"MapViewOfFile"));
        r->view.initialise();
        r->event = CreateEventW (&sa, FALSE, FALSE, nullptr);
        if (! r->event) return fail (HostState::LaunchFailed, mmsb::lastErr (L"CreateEvent"));

        wchar_t hm[24], he[24];
        std::swprintf (hm, 24, L"%llx", (unsigned long long) (uintptr_t) r->map);
        std::swprintf (he, 24, L"%llx", (unsigned long long) (uintptr_t) r->event);
        mmsb::LaunchRequest q;
        q.exePath = launchSpec.hostExe;
        q.commandLine = L"\"" + launchSpec.hostExe + L"\" " + hm + L" " + he + L" " + std::to_wstring (r->view.lay.generation) + L" "
            + std::to_wstring (cfg.channels) + L" " + std::to_wstring (cfg.blockFrames) + L" " + std::to_wstring (cfg.slots) + L" "
            + std::to_wstring (cfg.maxMidi) + L" " + std::to_wstring (cfg.rate) + L" " + (cfg.instrument ? L"i" : L"e") + L" "
            + launchSpec.uid + L" \"" + launchSpec.pluginPath + L"\"";
        q.sandboxed = launchSpec.sandboxed;
        q.containerName = launchSpec.containerName;
        q.memoryLimitMb = launchSpec.memoryLimitMb;
        q.allowChildProcesses = false;
        q.uiLimits = launchSpec.uiLimits;
        q.inherit = { r->map, r->event };
        std::wstring err;
        if (! mmsb::launch (q, proc, err)) return fail (HostState::LaunchFailed, err);

        // Wait for the host's verdict (control thread; bounded).
        const int64_t until = nowMs() + readyTimeoutMs;
        uint32_t st = 0;
        while ((st = r->view.header()->hostReady.load (std::memory_order_acquire)) == 0)
        {
            if (WaitForSingleObject (proc.process, 5) == WAIT_OBJECT_0) break;
            if (nowMs() > until) { stopProcess(); return fail (HostState::Timeout, L"host did not become ready"); }
        }
        st = r->view.header()->hostReady.load (std::memory_order_acquire);
        if (st != (uint32_t) HostState::Ready)
        {
            DWORD code = 0; GetExitCodeProcess (proc.process, &code);
            stopProcess();
            const HostState s = st >= 2 && st <= 5 ? (HostState) st : HostState::Crashed;
            return fail (s, L"host exit " + std::to_wstring (code) + L" detail " + std::to_wstring (r->view.header()->detail.load() & 0xFFFF) + L" win32 " + std::to_wstring (r->view.header()->detail.load() >> 16));
        }
        // Publish: the audio thread switches to the new region on its next block; the old one is retired, not freed.
        client.attach (&r->view, &postEvent, r->event);
        if (cur) retire (std::move (cur));
        cur = std::move (r);
        lastBeat = cur->view.header()->heartbeat.load(); lastBeatAt = nowMs();
        state = HostState::Ready;
        return state;
    }

    // Control thread, periodically: detects death or a hang (no heartbeat for hangMs), frees retired regions.
    // On a crash/hang the slot is force-bypassed (the user re-enables it) and, unless the crash loop limit is reached,
    // restarted after the guard's backoff. Returns the state after the call.
    HostState poll (DWORD hangMs = 2000, bool autoRestart = true)
    {
        freeRetired();
        if (state != HostState::Ready || ! cur) return state;
        const bool dead = WaitForSingleObject (proc.process, 0) == WAIT_OBJECT_0;
        const uint64_t beat = cur->view.header()->heartbeat.load (std::memory_order_relaxed);
        if (beat != lastBeat) { lastBeat = beat; lastBeatAt = nowMs(); }
        const bool hung = ! dead && nowMs() - lastBeatAt > (int64_t) hangMs;
        if (! dead && ! hung) return state;
        client.forceBypass.store (true, std::memory_order_relaxed); // blamed plugin stays bypassed until re-enabled
        crashes++;
        stopProcess();
        state = dead ? HostState::Crashed : HostState::Hung;
        if (! autoRestart) return state;
        const int64_t wait = guard.onCrash (nowMs());
        if (wait < 0) { state = HostState::Unavailable; return state; }
        Sleep ((DWORD) wait);
        if (start() == HostState::Ready) ++restarts;
        return state;
    }

    // Kills the host (profile lock, project close, test crash injection). The client falls back to the dry line.
    void kill() { if (proc.process) TerminateProcess (proc.process, 0xDEAD); }

    // Stops for good: kills the host and detaches the client. Regions stay until the audio thread moved on.
    void stop() { stopProcess(); state = HostState::Stopped; }

    int32_t latency() const
    {
        if (! cur) return 0;
        const int32_t l = cur->view.header()->latency.load (std::memory_order_relaxed);
        return l < 0 ? 0 : (l > 192000 ? 192000 : l); // untrusted: clamped
    }
    uint32_t crashes = 0;
    DWORD pid() const { return proc.pid; }
    uint32_t generation() const { return cur ? cur->view.lay.generation : 0; }

private:
    struct Region
    {
        HANDLE map = nullptr, event = nullptr;
        RegionView view;
        uint64_t retiredAtBlock = 0;
        ~Region()
        {
            if (view.base) UnmapViewOfFile (view.base);
            if (map) CloseHandle (map);
            if (event) CloseHandle (event);
        }
    };
    std::unique_ptr<Region> cur;
    std::vector<std::unique_ptr<Region>> retired;
    mmsb::Launched proc;
    HostConfig cfg;
    HostLaunch launchSpec;
    uint64_t lastBeat = 0;
    int64_t lastBeatAt = 0;

    static uint32_t nextGeneration() { static std::atomic<uint32_t> g { 0 }; return (g.fetch_add (1) % 0xFFFFFEu) + 1; }
    static void postEvent (void* h) { SetEvent ((HANDLE) h); }

    HostState fail (HostState s, const std::wstring& why) { state = s; lastError = why; return s; }

    void stopProcess()
    {
        if (proc.process)
        {
            TerminateProcess (proc.process, 0xDEAD);
            WaitForSingleObject (proc.process, 2000);
            CloseHandle (proc.process);
        }
        if (proc.job) CloseHandle (proc.job); // kill-on-close
        proc = mmsb::Launched {};
    }

    void retire (std::unique_ptr<Region> r)
    {
        r->retiredAtBlock = client.counters.blocks.load (std::memory_order_relaxed);
        retired.push_back (std::move (r));
    }

    // A retired region is freed once the audio thread finished two more blocks (it re-reads the region pointer at the
    // start of every block), or when nothing drives the client at all for a while (no device: nothing can be using it).
    void freeRetired()
    {
        const uint64_t b = client.counters.blocks.load (std::memory_order_relaxed);
        for (size_t i = 0; i < retired.size();)
        {
            if (b >= retired[i]->retiredAtBlock + 2) retired.erase (retired.begin() + (std::ptrdiff_t) i);
            else ++i;
        }
    }
};
} // namespace mmph
