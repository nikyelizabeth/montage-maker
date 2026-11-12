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

#include <psapi.h> // DAW-E6-2: GetProcessMemoryInfo (K32 export in kernel32, PSAPI_VERSION 2)

#include <chrono>
#include <cstdio>
#include <functional>
#include <memory>
#include <mutex>
#include <new>
#include <string>
#include <thread>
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
    // DAW-E3d: SHA-256 of the installed host. Non-empty = hostExe is a staged COPY: every (re)start opens it deny-write,
    // hashes it through that handle and refuses a mismatch (mmsb::LaunchRequest::expectedSha256).
    std::wstring expectedSha256;
};

// DAW-E3d: fixed token for why a launch failed (event field `detail`), classified from HostedSlot::lastError. Never the
// error text itself (it may hold a path); main maps the token to plain words (slotPlan.ts slotDetailText).
inline const char* launchDetail (const std::wstring& e)
{
    auto has = [&e] (const wchar_t* s) { return e.find (s) != std::wstring::npos; };
    if (has (L"open host exe") || has (L"CreateProcess failed (2)") || has (L"CreateProcess failed (3)")) return "host-missing";
    if (has (L"hash")) return "host-hash";
    if (has (L"stage")) return "stage";
    if (has (L"AppContainer") || has (L"container name") || has (L"apability")) return "sandbox-profile";
    if (has (L"memory limit") || has (L"JobObject")) return "memory";
    if (has (L"CreateProcess failed (5)")) return "access-denied";
    return "other";
}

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

    HostedSlot() { abortEv = CreateEventW (nullptr, TRUE, FALSE, nullptr); }
    HostedSlot (const HostedSlot&) = delete;
    HostedSlot& operator= (const HostedSlot&) = delete;
    ~HostedSlot() { stop(); client.attach (nullptr, nullptr, nullptr); cur.reset(); retired.clear(); if (abortEv) CloseHandle (abortEv); }

    // DAW-E3a2 (review): any thread may call abort(); a ready wait in start() or a restart backoff in poll() returns at once
    // (state Stopped). Only the owning thread touches the process; it stops the slot after an abort.
    void abort() { if (abortEv) SetEvent (abortEv); }
    bool aborted() const { return abortEv && WaitForSingleObject (abortEv, 0) == WAIT_OBJECT_0; }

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
        // DAW-E4a: the state mailbox (design section 10) lives and dies with this region (same generation).
        const size_t mb = stateMailboxBytes();
        r->stateMap = CreateFileMappingW (INVALID_HANDLE_VALUE, &sa, PAGE_READWRITE, 0, (DWORD) mb, nullptr);
        if (! r->stateMap) return fail (HostState::LaunchFailed, mmsb::lastErr (L"CreateFileMapping state"));
        r->stateBase = static_cast<uint8_t*> (MapViewOfFile (r->stateMap, FILE_MAP_READ | FILE_MAP_WRITE, 0, 0, mb));
        if (! r->stateBase) return fail (HostState::LaunchFailed, mmsb::lastErr (L"MapViewOfFile state"));
        stateMailboxInit (r->stateBase, r->view.lay.generation);
        r->stateReq = CreateEventW (&sa, FALSE, FALSE, nullptr);
        r->stateRep = CreateEventW (&sa, FALSE, FALSE, nullptr);
        if (! r->stateReq || ! r->stateRep) return fail (HostState::LaunchFailed, mmsb::lastErr (L"CreateEvent state"));

        wchar_t hm[24], he[24], hs[24], hq[24], hr[24];
        std::swprintf (hm, 24, L"%llx", (unsigned long long) (uintptr_t) r->map);
        std::swprintf (he, 24, L"%llx", (unsigned long long) (uintptr_t) r->event);
        std::swprintf (hs, 24, L"%llx", (unsigned long long) (uintptr_t) r->stateMap);
        std::swprintf (hq, 24, L"%llx", (unsigned long long) (uintptr_t) r->stateReq);
        std::swprintf (hr, 24, L"%llx", (unsigned long long) (uintptr_t) r->stateRep);
        mmsb::LaunchRequest q;
        q.exePath = launchSpec.hostExe;
        q.commandLine = L"\"" + launchSpec.hostExe + L"\" " + hm + L" " + he + L" " + hs + L" " + hq + L" " + hr + L" " + std::to_wstring (r->view.lay.generation) + L" "
            + std::to_wstring (cfg.channels) + L" " + std::to_wstring (cfg.blockFrames) + L" " + std::to_wstring (cfg.slots) + L" "
            + std::to_wstring (cfg.maxMidi) + L" " + std::to_wstring (cfg.rate) + L" " + (cfg.instrument ? L"i" : L"e") + L" "
            + launchSpec.uid + L" \"" + launchSpec.pluginPath + L"\"";
        q.sandboxed = launchSpec.sandboxed;
        q.containerName = launchSpec.containerName;
        q.memoryLimitMb = launchSpec.memoryLimitMb;
        q.allowChildProcesses = false;
        q.uiLimits = launchSpec.uiLimits;
        q.expectedSha256 = launchSpec.expectedSha256; // DAW-E3d: staged host, re-hashed at every (re)start
        // DAW-E3c: the loader builds an activation context for every plugin DLL with an embedded manifest and needs
        // read on HKLM SideBySide, which an LPAC lacks (load fails with error 5). registryRead = registry read only
        // (threat model 5.3). A refused launch is reported (LaunchFailed); never retried without it or unsandboxed.
        if (launchSpec.sandboxed) q.lpacCapabilities = { L"registryRead" };
        q.inherit = { r->map, r->event, r->stateMap, r->stateReq, r->stateRep };
        std::wstring err;
        if (! mmsb::launch (q, proc, err)) return fail (HostState::LaunchFailed, err);

        // Wait for the host's verdict (control thread; bounded).
        const int64_t until = nowMs() + readyTimeoutMs;
        uint32_t st = 0;
        while ((st = r->view.header()->hostReady.load (std::memory_order_acquire)) == 0)
        {
            HANDLE hs[2] = { proc.process, abortEv };
            const DWORD w = WaitForMultipleObjects (abortEv ? 2 : 1, hs, FALSE, 5);
            if (w == WAIT_OBJECT_0) break;
            if (w == WAIT_OBJECT_0 + 1) { stopProcess(); return fail (HostState::Stopped, L"aborted"); }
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
        // DAW-E4a (review): the state mailbox opens with the new host, and `onReady` (the runner: apply the pending or last
        // good state) runs BEFORE the audio client attaches, on the first start and on a restart inside poll() alike, so
        // the plugin never processes audible blocks with default settings when a state exists.
        stateRegion = r.get();
        state = HostState::Ready;
        stateClient.attach (r->stateBase, &postReq, &waitRep, this);
        editorClient.attach (r->stateBase); // DAW-E5a: a new host starts with no editor (main re-sends show if wanted)
        if (onReady) onReady (*this);
        if (WaitForSingleObject (proc.process, 0) == WAIT_OBJECT_0 || stateClient.faults != stateFaultsSeen)
        {
            // a protocol fault killed the host during the state apply (or it died): treat as a failed start
            stateFaultsSeen = stateClient.faults;
            stateClient.detach(); editorClient.detach(); stateRegion = nullptr;
            stopProcess();
            return fail (HostState::Crashed, L"host died or broke the state protocol during the state restore");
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
        lastHung = ! dead;
        if (! autoRestart) return state;
        // DAW-E3a2 (review): a failed restart (timeout, launch failure) is another crash for the guard, so a slot never
        // stays silently dead: it is restarted again after the backoff or becomes Unavailable at the limit. The backoff
        // wait ends at once on abort().
        for (;;)
        {
            const int64_t wait = guard.onCrash (nowMs());
            if (wait < 0) { state = HostState::Unavailable; return state; }
            if (abortEv && WaitForSingleObject (abortEv, (DWORD) wait) == WAIT_OBJECT_0) { state = HostState::Stopped; return state; }
            if (start() == HostState::Ready) { ++restarts; return state; }
            if (state == HostState::Stopped) return state; // aborted during the ready wait
        }
    }

    // ---- DAW-E4a: plugin state over the mailbox (owning thread only, never the audio thread) ----
    // Called inside start() after the host is ready and before the audio client attaches (also for a restart in poll()).
    std::function<void (HostedSlot&)> onReady;

    // A protocol fault kills the host (the poll() crash path takes over: forced bypass, restart).
    StateResult setState (const uint8_t* data, uint32_t n)
    {
        if (state != HostState::Ready || ! proc.process) return StateResult::Dead;
        const StateResult r = stateClient.set (data, n);
        if (r == StateResult::Fault) kill();
        return r;
    }
    template <typename Alloc>
    StateResult getState (Alloc&& alloc)
    {
        if (state != HostState::Ready || ! proc.process) return StateResult::Dead;
        const StateResult r = stateClient.get (std::forward<Alloc> (alloc));
        if (r == StateResult::Fault) kill();
        return r;
    }
    bool stateChannelOpen() const { return ! stateClient.isClosed(); }

    // ---- DAW-E5a: plugin editor over the editor block of the same mailbox (design section 15; owning thread only) ----
    // Publishes the editor's desired state and wakes the host's message loop. 0 = refused (invalid) or no running host.
    uint32_t editorPublish (const EditorDesired& d)
    {
        if (state != HostState::Ready || ! proc.process || ! stateRegion) return 0;
        const uint32_t n = editorClient.publish (d);
        if (n) SetEvent (stateRegion->stateReq);
        return n;
    }
    // Test hook (malformed command): written without validation.
    uint32_t editorPublishRaw (uint32_t op, uint32_t mode, int32_t x, int32_t y, int32_t w, int32_t h, uint32_t titleLen)
    {
        if (state != HostState::Ready || ! stateRegion) return 0;
        const uint32_t n = editorClient.publishRaw (op, mode, x, y, w, h, titleLen);
        if (n) SetEvent (stateRegion->stateReq);
        return n;
    }
    // Reads the host's report. A report that breaks the protocol kills the host (crash path); false = nothing new/valid.
    bool editorRead (EditorClient::Report& r)
    {
        bool fault = false;
        if (state != HostState::Ready || ! stateRegion) return false;
        if (editorClient.read (r, fault)) return true;
        if (fault) { ++editorFaults; kill(); }
        return false;
    }
    // Lock order (design section 12): close the editor window and wait (bounded) until the host reports it closed, it
    // dies, or the time runs out. Returns true when the host confirmed (or there was no editor / no host).
    bool editorCloseAndWait (DWORD ms)
    {
        EditorClient::Report r;
        if (! editorRead (r) || r.state == kEdStateNone || r.state == kEdStateClosed || r.state == kEdStateUnavailable) return true;
        EditorDesired d; d.op = kEdClose; d.mode = kModeClosed;
        const uint32_t n = editorPublish (d);
        if (! n) return false;
        const int64_t until = nowMs() + ms;
        while (nowMs() < until)
        {
            if (proc.process && WaitForSingleObject (proc.process, 5) == WAIT_OBJECT_0) return true;
            if (editorRead (r) && r.ackSeq >= n && r.state != kEdStateShown && r.state != kEdStateHidden) return true;
        }
        return false;
    }
    uint32_t editorFaults = 0;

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
    // DAW-E6-2: the host's CPU counters (thousandths of the block budget, clamped: untrusted); the peak is taken (reset to 0).
    // Supervisor thread only (the region changes on a restart).
    void takeCpu (uint32_t& avg, uint32_t& peak)
    {
        avg = peak = 0;
        if (! cur) return;
        auto* h = cur->view.header();
        avg = std::min<uint32_t> (h->cpuAvg.load (std::memory_order_relaxed), 1000000u);
        peak = std::min<uint32_t> (h->cpuPeak.exchange (0, std::memory_order_relaxed), 1000000u);
    }
    // DAW-E6-2 cp4: the host process's private bytes (commit charge, the plugin's own allocations included) in MiB, rounded
    // up so a running host never reads 0; 0 when no host runs. Supervisor thread only (the handle changes on a restart).
    uint32_t memoryMb() const
    {
        if (proc.process == nullptr || state != HostState::Ready) return 0;
        PROCESS_MEMORY_COUNTERS_EX m {};
        m.cb = sizeof m;
        if (! GetProcessMemoryInfo (proc.process, reinterpret_cast<PROCESS_MEMORY_COUNTERS*> (&m), sizeof m)) return 0;
        return (uint32_t) std::min<uint64_t> (((uint64_t) m.PrivateUsage + (1u << 20) - 1) >> 20, 1u << 20);
    }
    uint32_t crashes = 0;
    bool lastHung = false; // the last detected failure was a hang (no heartbeat), not a dead process
    DWORD pid() const { return proc.pid; }
    uint32_t generation() const { return cur ? cur->view.lay.generation : 0; }

private:
    struct Region
    {
        HANDLE map = nullptr, event = nullptr;
        HANDLE stateMap = nullptr, stateReq = nullptr, stateRep = nullptr; // DAW-E4a state mailbox
        uint8_t* stateBase = nullptr;
        RegionView view;
        uint64_t retiredAtBlock = 0;
        ~Region()
        {
            if (view.base) UnmapViewOfFile (view.base);
            if (map) CloseHandle (map);
            if (event) CloseHandle (event);
            if (stateBase) { SecureZeroMemory (stateBase, stateMailboxBytes()); UnmapViewOfFile (stateBase); } // plaintext state of protected projects
            if (stateMap) CloseHandle (stateMap);
            if (stateReq) CloseHandle (stateReq);
            if (stateRep) CloseHandle (stateRep);
        }
    };
    StateClient stateClient;
    EditorClient editorClient;
    Region* stateRegion = nullptr;
    uint32_t stateFaultsSeen = 0;

    // StateClient callbacks: signal req; wait for rep, the host's death or abort().
    static void postReq (void* self) { auto* s = static_cast<HostedSlot*> (self); if (s->stateRegion) SetEvent (s->stateRegion->stateReq); }
    static int waitRep (void* self, uint32_t ms)
    {
        auto* s = static_cast<HostedSlot*> (self);
        if (! s->stateRegion || ! s->proc.process) return 2;
        HANDLE hs[3] = { s->stateRegion->stateRep, s->proc.process, s->abortEv };
        const DWORD w = WaitForMultipleObjects (s->abortEv ? 3 : 2, hs, FALSE, ms);
        if (w == WAIT_OBJECT_0) return 0;
        if (w == WAIT_TIMEOUT) return 1;
        return w == WAIT_OBJECT_0 + 1 ? 2 : 3;
    }
    std::unique_ptr<Region> cur;
    std::vector<std::unique_ptr<Region>> retired;
    mmsb::Launched proc;
    HostConfig cfg;
    HostLaunch launchSpec;
    uint64_t lastBeat = 0;
    int64_t lastBeatAt = 0;
    HANDLE abortEv = nullptr;

    static uint32_t nextGeneration() { static std::atomic<uint32_t> g { 0 }; return (g.fetch_add (1) % 0xFFFFFEu) + 1; }
    static void postEvent (void* h) { SetEvent ((HANDLE) h); }

    HostState fail (HostState s, const std::wstring& why) { state = s; lastError = why; return s; }

    void stopProcess()
    {
        stateClient.detach(); editorClient.detach(); stateRegion = nullptr; stateFaultsSeen = stateClient.faults;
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

// ---- DAW-E3a2: service-side slot runner (design section 14) ----------------------------------------------------------------

// Opens the plugin binary that `pluginPath` names (the file itself, or Contents\x86_64-win\<name> inside a bundle folder)
// with read sharing only (nobody can write, rename or delete it while the handle is held), and checks by handle: not a
// reparse point (bundle folder and Contents folder too), final path = the requested one, size and mtime (ms, as main's
// scan cache rounds them) equal to the scan record. Returns the held handle, or INVALID_HANDLE_VALUE with `why`.
inline HANDLE pinPluginBinary (const std::wstring& pluginPath, uint64_t size, int64_t mtimeMs, std::wstring& why)
{
    auto reparse = [] (const std::wstring& p) { const DWORD a = GetFileAttributesW (p.c_str()); return a == INVALID_FILE_ATTRIBUTES || (a & FILE_ATTRIBUTE_REPARSE_POINT) != 0; };
    const DWORD a = GetFileAttributesW (pluginPath.c_str());
    if (a == INVALID_FILE_ATTRIBUTES) { why = L"missing"; return INVALID_HANDLE_VALUE; }
    std::wstring binary = pluginPath;
    if (a & FILE_ATTRIBUTE_DIRECTORY)
    {
        const std::wstring name = pluginPath.substr (pluginPath.find_last_of (L'\\') + 1);
        if (reparse (pluginPath) || reparse (pluginPath + L"\\Contents") || reparse (pluginPath + L"\\Contents\\x86_64-win")) { why = L"reparse"; return INVALID_HANDLE_VALUE; }
        binary = pluginPath + L"\\Contents\\x86_64-win\\" + name;
    }
    HANDLE h = CreateFileW (binary.c_str(), GENERIC_READ, FILE_SHARE_READ, nullptr, OPEN_EXISTING, FILE_FLAG_OPEN_REPARSE_POINT, nullptr);
    if (h == INVALID_HANDLE_VALUE) { why = L"open " + std::to_wstring (GetLastError()); return INVALID_HANDLE_VALUE; }
    BY_HANDLE_FILE_INFORMATION fi {};
    wchar_t fin[1100];
    const DWORD fl = GetFinalPathNameByHandleW (h, fin, 1100, FILE_NAME_NORMALIZED | VOLUME_NAME_DOS);
    std::wstring finalPath = fl > 0 && fl < 1100 ? std::wstring (fin, fl) : std::wstring();
    if (finalPath.rfind (L"\\\\?\\", 0) == 0) finalPath = finalPath.substr (4);
    const bool okInfo = GetFileInformationByHandle (h, &fi) != 0;
    const uint64_t sz = ((uint64_t) fi.nFileSizeHigh << 32) | fi.nFileSizeLow;
    const uint64_t ft = ((uint64_t) fi.ftLastWriteTime.dwHighDateTime << 32) | fi.ftLastWriteTime.dwLowDateTime;
    const int64_t ms = (int64_t) ((ft - 116444736000000000ull + 5000ull) / 10000ull); // FILETIME -> Unix ms, rounded
    if (! okInfo || (fi.dwFileAttributes & (FILE_ATTRIBUTE_REPARSE_POINT | FILE_ATTRIBUTE_DIRECTORY)) != 0) why = L"not a plain file";
    else if (finalPath.empty() || CompareStringOrdinal (finalPath.c_str(), -1, binary.c_str(), -1, TRUE) != CSTR_EQUAL) why = L"path differs";
    else if (sz != size || (ms - mtimeMs > 1 || mtimeMs - ms > 1)) why = L"file changed since the scan";
    else return h;
    CloseHandle (h);
    return INVALID_HANDLE_VALUE;
}

// ---- DAW-E4a: service-side state buffers (design section 10) ----
// Every staging / last-good / read buffer counts against one service-wide budget (refused beyond it, never swapped to
// disk) and is zeroed when freed (plaintext state of protected projects).
constexpr uint64_t kStateBudgetBytes = 256ull * 1024 * 1024;
constexpr uint32_t kStateChunkBytes = 32768; // per protocol 15 put/pull message (base64 inside one 64 KiB JSON frame)
inline std::atomic<uint64_t>& stateBudgetUsed() { static std::atomic<uint64_t> used { 0 }; return used; }
using StateBuf = std::shared_ptr<std::vector<uint8_t>>;
inline StateBuf makeStateBuf (uint32_t n)
{
    auto& used = stateBudgetUsed();
    uint64_t cur = used.load();
    do { if (cur + n > kStateBudgetBytes) return nullptr; } while (! used.compare_exchange_weak (cur, cur + n));
    auto* v = new (std::nothrow) std::vector<uint8_t>();
    if (v) { try { v->resize (n); } catch (...) { delete v; v = nullptr; } }
    if (! v) { used.fetch_sub (n); return nullptr; }
    return StateBuf (v, [n] (std::vector<uint8_t>* p) { if (! p->empty()) SecureZeroMemory (p->data(), p->size()); delete p; stateBudgetUsed().fetch_sub (n); });
}
inline uint32_t stateCrc32 (const uint8_t* d, size_t n) // CRC-32 (IEEE), as crc32() in src/shared/plugins/pluginState.ts
{
    static uint32_t table[256];
    static const bool init = [] { for (uint32_t i = 0; i < 256; ++i) { uint32_t c = i; for (int k = 0; k < 8; ++k) c = c & 1 ? 0xEDB88320u ^ (c >> 1) : c >> 1; table[i] = c; } return true; }();
    (void) init;
    uint32_t c = 0xFFFFFFFFu;
    for (size_t i = 0; i < n; ++i) c = table[(c ^ d[i]) & 0xFF] ^ (c >> 8);
    return c ^ 0xFFFFFFFFu;
}

// What the control thread reports to main for one state operation (event `pluginState`).
struct StateEvent
{
    std::string track;
    int slot = 0;
    uint32_t epoch = 0;
    std::string op, result; // op: set | get; result: applied | ready | refused | too-large | timeout | not-running | fault
    uint32_t bytes = 0, crc = 0;
};

// DAW-E5a: what the control thread reports to main for one slot's editor (event `pluginEditor`). Fixed names only.
//   kind bounds (state shown | hidden, rect in physical pixels) | closed (reason command | user | host-ended | restarted |
//   stopped) | unavailable (reason no-editor | create-failed | not-running)
struct EditorEvent
{
    std::string track;
    int slot = 0;
    uint32_t epoch = 0;
    std::string kind, state, reason;
    EditorRect rect;
    bool resizable = false;
    uint32_t ack = 0;
};

// What the control thread reports to main for one slot (event `pluginSlot`).
struct SlotEvent
{
    std::string track;
    int slot = 0;
    uint32_t epoch = 0;
    std::string state, reason; // fixed names only (never a path or plugin-supplied text)
    std::string detail;        // DAW-E3d: launchDetail token for launch-failed / bad-args refusals, else empty
    int32_t latency = 0;
    uint32_t crashes = 0, restarts = 0;
    uint64_t hostLate = 0, sanitised = 0;
    bool forcedBypass = false;
    uint32_t cpuMilli = 0, peakCpuMilli = 0; // DAW-E6-2: host processing time, thousandths of the block budget
    uint32_t memoryMb = 0;                   // DAW-E6-2 cp4: host process private bytes (MiB)
    uint64_t underruns = 0;                  // DAW-E6-2 cp4: device xruns since the slot became ready (set by the service)
};

// One hosted slot with its own supervisor thread: starts the host (bounded ready wait, interruptible), polls every
// ~100 ms (crash/hang -> forced bypass + restart through the guard), and reports state changes. The control thread
// publishes `insert` to the engine only after a `ready` state and unpublishes it before reconfigure()/quit().
class SlotRunner
{
public:
    // DAW-E3d: keeps a sandboxed slot's stage folder alive (Main.cpp StageLease). Declared FIRST so it is released LAST:
    // after the destructor stopped the host, joined the thread and closed the pinned binary.
    std::shared_ptr<void> keep;
    const std::string track;
    const int slot;                 // 0..3 effect insert; -1 = the track's instrument (DAW-E3b, protocol 14)
    const uint32_t epoch;
    HostedSlot host;
    PluginInsert insert;
    // DAW-E3a2 cp4: a render session's own slot (set before reconfigure). The insert runs in lockstep and the runner never
    // restarts the host: a crash or hang fails the render (design section 12), it is not bypassed silently.
    bool offline = false;

    SlotRunner (std::string t, int s, uint32_t e, const HostLaunch& l, HANDLE pinned)
        : track (std::move (t)), slot (s), epoch (e), launch (l), file (pinned)
    {
        cmdEv = CreateEventW (nullptr, FALSE, FALSE, nullptr);
        host.onReady = [this] (HostedSlot& h) { restoreOnReady (h); };
    }
    ~SlotRunner()
    {
        quit();
        if (th.joinable()) th.join();
        if (cmdEv) CloseHandle (cmdEv);
        if (file != INVALID_HANDLE_VALUE && file != nullptr) CloseHandle (file);
    }
    SlotRunner (const SlotRunner&) = delete;
    SlotRunner& operator= (const SlotRunner&) = delete;

    // Control thread. Starts (or restarts with another block size / rate) the host; the insert must be unpublished.
    void reconfigure (const HostConfig& c)
    {
        { std::lock_guard<std::mutex> g (mu); pendingCfg = c; hasCfg = true; }
        SetEvent (cmdEv);
        if (! th.joinable()) th = std::thread ([this] { run(); });
    }
    // Any thread: stop for good (aborts a ready wait or a backoff at once). The thread ends by itself.
    void quit() { stopFlag.store (true); host.abort(); if (cmdEv) SetEvent (cmdEv); }
    bool finished() const { return ! th.joinable() || doneFlag.load(); }
    // Test hook: crash injection, carried out by the slot's own thread.
    void killHost() { killFlag.store (true); SetEvent (cmdEv); }

    // Control thread: drains the state changes reported since the last call.
    std::vector<SlotEvent> takeEvents() { std::lock_guard<std::mutex> g (mu); std::vector<SlotEvent> out; out.swap (events); return out; }
    SlotEvent snapshot (const char* state) const
    {
        SlotEvent e; e.track = track; e.slot = slot; e.epoch = epoch; e.state = state;
        e.latency = latencyNow(); e.crashes = crashes.load(); e.restarts = restarts.load();
        e.hostLate = host.client.counters.hostLate.load (std::memory_order_relaxed);
        e.sanitised = host.client.counters.sanitised.load (std::memory_order_relaxed);
        e.forcedBypass = host.client.forceBypass.load (std::memory_order_relaxed);
        e.cpuMilli = cpuAvg.load(); e.peakCpuMilli = std::max (cpuPeak.load(), e.cpuMilli);
        e.memoryMb = memMb.load();
        return e;
    }
    uint32_t memoryNow() const { return memMb.load(); }
    // DAW-E6-2: the service reported the peak; the next report starts a new window.
    void resetCpuPeak() { cpuPeak.store (0); }
    uint32_t cpuNow() const { return cpuAvg.load(); }
    // Total latency this slot adds to its track (samples): handoff/adapter + the plugin's reported (clamped) latency. A
    // bypassed plugin keeps it (ME-3: no timing jump). DAW-E3b: an instrument slot (slot -1) has no block adapter: one
    // handoff block live, zero in lockstep. DAW-E6 PDC sums this per track.
    int32_t latencyNow() const
    {
        const uint32_t own = slot < 0 ? (offline ? 0u : host.client.latencySamples()) : insert.latencySamples();
        return (int32_t) own + lat.load();
    }
    bool readyNow() const { return ready.load(); }

    // ---- DAW-E4a state (protocol 15). Control thread: put/apply/get/pull/release; the runner thread talks to the host.
    std::string statePut (uint32_t offset, uint32_t total, const uint8_t* d, size_t n)
    {
        if (offset == 0)
        {
            staging.reset(); staged = 0;
            if (total < 1 || total > kStateCap) return "state size out of range";
            staging = makeStateBuf (total);
            if (! staging) return "state memory budget exceeded";
        }
        if (! staging || total != staging->size() || offset != staged || n < 1 || n > kStateChunkBytes || (uint64_t) offset + n > total)
        {
            staging.reset(); staged = 0;
            return "state chunk out of order";
        }
        std::memcpy (staging->data() + offset, d, n);
        staged += (uint32_t) n;
        return {};
    }
    std::string stateApply (uint32_t bytes, uint32_t crc)
    {
        if (! staging || staged != staging->size() || bytes != staged) { staging.reset(); staged = 0; return "state incomplete"; }
        if (stateCrc32 (staging->data(), staging->size()) != crc) { staging.reset(); staged = 0; return "state checksum does not match"; }
        { std::lock_guard<std::mutex> g (mu); pendingSet = std::move (staging); }
        staged = 0;
        SetEvent (cmdEv);
        return {};
    }
    void stateGet() { { std::lock_guard<std::mutex> g (mu); wantGet = true; } SetEvent (cmdEv); }
    std::string statePull (uint32_t offset, std::vector<uint8_t>& out, uint32_t& total)
    {
        std::lock_guard<std::mutex> g (mu);
        if (! readBuf) return "no state to read";
        total = (uint32_t) readBuf->size();
        if (offset > total || (offset == total && total != 0)) return "state offset out of range";
        const uint32_t n = std::min (kStateChunkBytes, total - offset);
        out.assign (readBuf->begin() + offset, readBuf->begin() + offset + n);
        return {};
    }
    void stateRelease() { std::lock_guard<std::mutex> g (mu); readBuf.reset(); }
    std::vector<StateEvent> takeStateEvents() { std::lock_guard<std::mutex> g (mu); std::vector<StateEvent> o; o.swap (stateEvents); return o; }
    // The state a render session's own host starts with (the live slot's last applied or read state); seeded before the
    // render runner's thread starts.
    StateBuf lastGoodState() { std::lock_guard<std::mutex> g (mu); return lastGood; }
    void seedState (StateBuf b) { std::lock_guard<std::mutex> g (mu); lastGood = std::move (b); }

    // ---- DAW-E5a editor (protocol 16, design section 15). Control thread: editorCommand / takeEditorEvents; the runner
    // thread publishes to the host, polls its report and turns changes into events. `op` is applied on top of the last
    // desired state (hide / close keep the last bounds and title), so the host always gets a whole state.
    std::string editorCommand (uint32_t op, const EditorRect& r, const std::u16string& title, bool activate)
    {
        if (offline) return "no editor for a render session";
        std::lock_guard<std::mutex> g (mu);
        EditorDesired d = editorWant;
        d.op = op; d.activate = activate ? 1u : 0u;
        d.mode = op == kEdClose ? kModeClosed : (op == kEdHide ? kModeHidden : (op == kEdShow ? kModeShown : (d.mode == kModeHidden ? kModeHidden : kModeShown)));
        if (op == kEdShow || op == kEdMove) d.r = r;
        if (op == kEdShow)
        {
            if (title.size() > kEditorTitleMax) return "editor title too long";
            d.titleLen = (uint32_t) title.size();
            for (size_t i = 0; i < title.size(); ++i) d.title[i] = (uint16_t) title[i];
        }
        if (! editorDesiredValid (d)) return "bad editor command";
        editorWant = d; editorPending = true;
        SetEvent (cmdEv);
        return {};
    }
    std::vector<EditorEvent> takeEditorEvents() { std::lock_guard<std::mutex> g (mu); std::vector<EditorEvent> o; o.swap (editorEvents); return o; }

private:
    EditorDesired editorWant;           // under mu
    bool editorPending = false;         // under mu
    EditorClient::Report editorSeen;    // runner thread
    bool editorOpen = false;            // runner thread: the host reported shown or hidden
    std::vector<EditorEvent> editorEvents;

    void postEditor (const char* kind, const char* state, const char* reason, const EditorClient::Report& r)
    {
        EditorEvent e; e.track = track; e.slot = slot; e.epoch = epoch; e.kind = kind; e.state = state; e.reason = reason;
        e.rect = r.r; e.resizable = (r.flags & kEdFlagResizable) != 0; e.ack = r.ackSeq;
        std::lock_guard<std::mutex> g (mu);
        if (editorEvents.size() < 64) editorEvents.push_back (std::move (e));
    }
    // Runner thread: the editor is gone with its host (crash, restart for a new device setup); main marks it parked.
    void editorGone (const char* reason)
    {
        if (editorOpen) postEditor ("closed", "closed", reason, EditorClient::Report {});
        editorOpen = false; editorSeen = EditorClient::Report {};
        std::lock_guard<std::mutex> g (mu);
        editorWant.mode = kModeClosed; editorPending = false;
    }
    // Runner thread, before every host stop (lock, remove, quit, reconfigure): the editor window is destroyed by the host
    // first (bounded wait), then the host is killed (design section 12).
    void closeEditorFirst (const char* reason)
    {
        if (editorOpen && host.state == HostState::Ready)
        {
            const bool confirmed = host.editorCloseAndWait (500);
            postEditor ("closed", "closed", confirmed ? reason : "host-ended", EditorClient::Report {});
            editorOpen = false; editorSeen = EditorClient::Report {};
            std::lock_guard<std::mutex> g (mu);
            editorWant.mode = kModeClosed; editorPending = false;
        }
        else editorGone ("host-ended");
    }
    void serviceEditor()
    {
        EditorDesired d; bool send = false;
        { std::lock_guard<std::mutex> g (mu); if (editorPending) { d = editorWant; editorPending = false; send = true; } }
        if (send)
        {
            if (host.state != HostState::Ready) { EditorClient::Report z; postEditor ("unavailable", "unavailable", "not-running", z); }
            else host.editorPublish (d);
        }
        if (host.state != HostState::Ready) return;
        EditorClient::Report r;
        if (! host.editorRead (r)) return;
        const bool changed = r.ackSeq != editorSeen.ackSeq || r.state != editorSeen.state || r.reason != editorSeen.reason || r.flags != editorSeen.flags
            || r.r.x != editorSeen.r.x || r.r.y != editorSeen.r.y || r.r.w != editorSeen.r.w || r.r.h != editorSeen.r.h;
        if (! changed) return;
        editorSeen = r;
        switch (r.state)
        {
            case kEdStateShown: editorOpen = true; postEditor ("bounds", "shown", "", r); break;
            case kEdStateHidden: editorOpen = true; postEditor ("bounds", "hidden", "", r); break;
            case kEdStateClosed: editorOpen = false; postEditor ("closed", "closed", r.reason == kEdReasonUser ? "user" : "command", r); break;
            case kEdStateUnavailable: editorOpen = false; postEditor ("unavailable", "unavailable", r.reason == kEdReasonNoEditor ? "no-editor" : "create-failed", r); break;
            default: break;
        }
    }

    StateBuf staging, pendingSet, lastGood, readBuf; // staging: control thread only; the rest under mu
    uint32_t staged = 0;
    bool wantGet = false;
    std::vector<StateEvent> stateEvents;

    void postState (const char* op, StateResult r, const char* okName, uint32_t bytes = 0, uint32_t crc = 0)
    {
        StateEvent e; e.track = track; e.slot = slot; e.epoch = epoch; e.op = op;
        e.result = r == StateResult::Ok ? okName : stateResultName (r);
        e.bytes = bytes; e.crc = crc;
        std::lock_guard<std::mutex> g (mu);
        if (stateEvents.size() < 64) stateEvents.push_back (std::move (e));
    }

    // Runs inside HostedSlot::start() (first start and every restart), before the audio client attaches: the pending state
    // (from main) or the last good one goes in first. Offline (render): a state that cannot be restored fails the start, so
    // an export never renders the plugin with default settings silently.
    void restoreOnReady (HostedSlot& h)
    {
        StateBuf p, use;
        { std::lock_guard<std::mutex> g (mu); p = std::move (pendingSet); use = p ? p : lastGood; }
        if (! use) return;
        const StateResult r = h.setState (use->data(), (uint32_t) use->size());
        if (r == StateResult::Ok) { std::lock_guard<std::mutex> g (mu); lastGood = use; }
        if (p || r != StateResult::Ok) postState ("set", r, "applied", (uint32_t) use->size());
        if (r != StateResult::Ok && offline) h.kill();
    }

    // Runner thread, host ready: a state main sent while the plugin runs, then a read request.
    void serviceState()
    {
        StateBuf p; bool g = false;
        { std::lock_guard<std::mutex> l (mu); p = std::move (pendingSet); g = wantGet; wantGet = false; }
        if (p)
        {
            const StateResult r = host.setState (p->data(), (uint32_t) p->size());
            if (r == StateResult::Ok) { std::lock_guard<std::mutex> l (mu); lastGood = p; }
            postState ("set", r, "applied", (uint32_t) p->size());
        }
        if (g)
        {
            StateBuf b;
            const StateResult r = host.getState ([&b] (uint32_t n) -> uint8_t* { b = makeStateBuf (n); return b ? b->data() : nullptr; });
            if (r == StateResult::Ok && b)
            {
                const uint32_t crc = stateCrc32 (b->data(), b->size());
                { std::lock_guard<std::mutex> l (mu); lastGood = b; readBuf = b; }
                postState ("get", r, "ready", (uint32_t) b->size(), crc);
            }
            else postState ("get", r == StateResult::Ok ? StateResult::NoMemory : r, "ready");
        }
    }
    bool stateWork() { std::lock_guard<std::mutex> l (mu); return pendingSet != nullptr || wantGet; }

    HostLaunch launch;
    HANDLE file = INVALID_HANDLE_VALUE, cmdEv = nullptr;
    std::thread th;
    std::mutex mu;
    std::vector<SlotEvent> events;
    HostConfig pendingCfg;
    bool hasCfg = false;
    std::atomic<bool> stopFlag { false }, doneFlag { false }, killFlag { false }, ready { false };
    std::atomic<int32_t> lat { 0 };
    std::atomic<uint32_t> crashes { 0 }, restarts { 0 };
    std::atomic<uint32_t> cpuAvg { 0 }, cpuPeak { 0 }; // DAW-E6-2: thousandths of the block budget
    std::atomic<uint32_t> memMb { 0 };                 // DAW-E6-2 cp4: host private bytes, MiB

    void post (const char* state, const char* reason = "")
    {
        crashes.store (host.crashes); restarts.store (host.restarts);
        SlotEvent e = snapshot (state); e.reason = reason;
        if (std::string (reason) == "launch-failed" || std::string (reason) == "bad-args") e.detail = launchDetail (host.lastError);        std::lock_guard<std::mutex> g (mu);
        if (events.size() < 64) events.push_back (std::move (e));
    }

    void run()
    {
        while (! stopFlag.load())
        {
            WaitForSingleObject (cmdEv, 100);
            if (stopFlag.load()) break;
            HostConfig c; bool cfgNow = false;
            { std::lock_guard<std::mutex> g (mu); if (hasCfg) { c = pendingCfg; hasCfg = false; cfgNow = true; } }
            if (cfgNow)
            {
                ready.store (false);
                if (! offline) closeEditorFirst ("restarted"); // DAW-E5a: window first, then the host
                host.stop();
                if (! host.configure (c, launch)) { post ("refused", hostStateName (host.state)); continue; }
                if (offline) insert.prepareLockstep (&host.client, c.channels, c.blockFrames);
                else insert.prepare (&host.client, c.channels, c.blockFrames);
                post ("starting");
                const HostState s = host.start();
                if (stopFlag.load()) break;
                lat.store (host.latency());
                if (s == HostState::Ready) { ready.store (true); post ("ready"); }
                else post ("refused", hostStateName (s));
                continue;
            }
            if (killFlag.exchange (false)) host.kill();
            // DAW-E4a: state work while the plugin runs; a host that is not running answers at once (main keeps its blob).
            if (! offline && stateWork())
            {
                if (host.state == HostState::Ready) serviceState();
                else if (host.state != HostState::Stopped)
                {
                    bool g = false; StateBuf p;
                    { std::lock_guard<std::mutex> l (mu); g = wantGet; wantGet = false; p = std::move (pendingSet); }
                    if (p) { std::lock_guard<std::mutex> l (mu); lastGood = p; } // applied at the next successful start
                    if (p) postState ("set", StateResult::Dead, "applied");
                    if (g) postState ("get", StateResult::Dead, "ready");
                }
            }
            if (! offline) serviceEditor(); // DAW-E5a
            if (offline || host.state != HostState::Ready) continue;
            lat.store (host.latency()); // DAW-E6-2: the plugin may change its latency while running (the service re-plans PDC)
            {   // DAW-E6-2 cp3: CPU of this plugin (average, and the peak since the service last reported it)
                uint32_t a = 0, p = 0;
                host.takeCpu (a, p);
                cpuAvg.store (a);
                uint32_t held = cpuPeak.load();
                while (p > held && ! cpuPeak.compare_exchange_weak (held, p)) {}
                memMb.store (host.memoryMb()); // cp4
            }
            const uint32_t before = host.crashes;
            const HostState s = host.poll (2000, true);
            if (host.crashes != before)
            {
                editorGone ("host-ended"); // DAW-E5a: the service reports it (the host cannot)
                post ("crashed", host.lastHung ? "hung" : "crashed");
                if (s == HostState::Ready) { lat.store (host.latency()); post ("restarted"); }
                else if (s == HostState::Unavailable) post ("unavailable", "restart limit");
            }
        }
        ready.store (false);
        if (! offline) closeEditorFirst ("stopped"); // DAW-E5a: lock / remove / quit: window destroyed before the kill
        host.stop();
        doneFlag.store (true);
    }
};
} // namespace mmph
