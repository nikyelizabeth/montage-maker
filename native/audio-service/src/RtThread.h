// Real-time thread and memory setup for the audio service (NATIVE-rt-thread-priority-and-stall-fix, 1.6.9).
// Plain C++17 + Win32, no JUCE: included by Main.cpp, RtEngine.h (heavy-buffer locking) and test/rt_test.cpp (soak pacer).
// Nothing here runs per block. applyRtPriority() is a one-time kernel call per audio thread (the first callback on a new
// device thread), the same kind of call JUCE's own WASAPI thread makes at start; everything else is control-thread only.
#pragma once

#include <cstddef>
#include <cstdint>

#ifdef _WIN32
 #ifndef NOMINMAX
  #define NOMINMAX
 #endif
 #include <windows.h>
 #include <avrt.h>
 #pragma comment(lib, "avrt.lib")
 #pragma comment(lib, "winmm.lib")
 #include <timeapi.h>
#endif

namespace mmrt
{
// What the audio thread got. Mmcss = registered with the "Pro Audio" MMCSS task at AVRT_PRIORITY_HIGH; TimeCritical =
// MMCSS failed, THREAD_PRIORITY_TIME_CRITICAL instead; Failed = neither (the thread keeps its priority).
enum class RtPriority : int { None = 0, Mmcss = 1, TimeCritical = 2, Failed = 3 };

inline const char* rtPriorityName (RtPriority p) noexcept
{
    switch (p)
    {
        case RtPriority::Mmcss: return "MMCSS Pro Audio (high)";
        case RtPriority::TimeCritical: return "THREAD_PRIORITY_TIME_CRITICAL (MMCSS unavailable)";
        case RtPriority::Failed: return "unchanged (MMCSS and TIME_CRITICAL refused)";
        default: return "not applied";
    }
}

// Raises the CALLING thread. `mmcss` receives the MMCSS handle (nullptr if none) for revertRtPriority on the same thread.
// No allocation; one-time per thread.
inline RtPriority applyRtPriority (void*& mmcss) noexcept
{
    mmcss = nullptr;
#ifdef _WIN32
    DWORD taskIndex = 0;
    if (HANDLE h = AvSetMmThreadCharacteristicsW (L"Pro Audio", &taskIndex))
    {
        mmcss = h;
        if (AvSetMmThreadPriority (h, AVRT_PRIORITY_HIGH)) return RtPriority::Mmcss;
        AvRevertMmThreadCharacteristics (h); // registered but could not be raised: use the plain fallback instead
        mmcss = nullptr;
    }
    if (SetThreadPriority (GetCurrentThread(), THREAD_PRIORITY_TIME_CRITICAL)) return RtPriority::TimeCritical;
    return RtPriority::Failed;
#else
    return RtPriority::None;
#endif
}

// Same thread as applyRtPriority. (A device thread that simply exits needs no revert: MMCSS releases it with the thread.)
inline void revertRtPriority (void* mmcss, RtPriority p) noexcept
{
#ifdef _WIN32
    if (p == RtPriority::Mmcss && mmcss != nullptr) AvRevertMmThreadCharacteristics ((HANDLE) mmcss);
    else if (p == RtPriority::TimeCritical) SetThreadPriority (GetCurrentThread(), THREAD_PRIORITY_NORMAL);
#else
    (void) mmcss; (void) p;
#endif
}

// RAII for threads we own (the soak pacer, tests): raise on construction, revert on destruction, same thread.
class ScopedRtThread
{
public:
    ScopedRtThread() noexcept : applied (applyRtPriority (handle)) {}
    ~ScopedRtThread() { revertRtPriority (handle, applied); }
    ScopedRtThread (const ScopedRtThread&) = delete;
    ScopedRtThread& operator= (const ScopedRtThread&) = delete;
    RtPriority priority() const noexcept { return applied; }
private:
    void* handle = nullptr;
    RtPriority applied;
};

// 1 ms system timer resolution for the owner's lifetime (paired timeEndPeriod). Timed waits (null clock, pacer) rely on it.
class ScopedTimerResolution
{
public:
    ScopedTimerResolution() noexcept
    {
#ifdef _WIN32
        ok = timeBeginPeriod (1) == TIMERR_NOERROR;
#endif
    }
    ~ScopedTimerResolution()
    {
#ifdef _WIN32
        if (ok) timeEndPeriod (1);
#endif
    }
    ScopedTimerResolution (const ScopedTimerResolution&) = delete;
    ScopedTimerResolution& operator= (const ScopedTimerResolution&) = delete;
    bool active() const noexcept { return ok; }
private:
    bool ok = false;
};

// Working-set floor so Windows does not trim the audio pages while the service idles between callbacks (the 1 h soak saw the
// working set fall to 4.6 MB mid-run, i.e. page faults on the audio thread when the pages were touched again).
// Tries a HARD minimum first, then a soft one. Returns 2 = hard, 1 = soft, 0 = refused. Control thread, once at start.
constexpr size_t kRtWorkingSetMin = (size_t) 128 << 20; // engine buffers (~10 MB + up to 18 MB delay/reverb pool) + headroom
constexpr size_t kRtWorkingSetMax = (size_t) 2048 << 20; // soft maximum only (MAX_DISABLE): the clip store may need more
inline int reserveWorkingSet (size_t minBytes = kRtWorkingSetMin, size_t maxBytes = kRtWorkingSetMax) noexcept
{
#ifdef _WIN32
    HANDLE p = GetCurrentProcess();
    if (SetProcessWorkingSetSizeEx (p, minBytes, maxBytes, QUOTA_LIMITS_HARDWS_MIN_ENABLE | QUOTA_LIMITS_HARDWS_MAX_DISABLE)) return 2;
    if (SetProcessWorkingSetSizeEx (p, minBytes, maxBytes, QUOTA_LIMITS_HARDWS_MIN_DISABLE | QUOTA_LIMITS_HARDWS_MAX_DISABLE)) return 1;
    return 0;
#else
    (void) minBytes; (void) maxBytes;
    return 0;
#endif
}

// Totals of what lockRealtimeMemory did (control thread only; relaxed counters for the log line / tests).
struct RtMemoryCounters
{
    uint64_t lockedBytes = 0, lockFailures = 0, prefaultedBytes = 0;
};
inline RtMemoryCounters& rtMemoryCounters() noexcept { static RtMemoryCounters c; return c; }

// Pre-touches every page of [p, p + bytes) (read + write back the same byte, so zero pages become private and resident) and
// pins it with VirtualLock. Only for buffers that live as long as the engine (never freed while locked). Control thread only;
// never call on the audio thread. A lock failure (quota) is counted, the prefault still helps.
inline bool lockRealtimeMemory (void* p, size_t bytes) noexcept
{
    if (p == nullptr || bytes == 0) return false;
    auto& c = rtMemoryCounters();
    volatile unsigned char* b = (volatile unsigned char*) p;
    const size_t page = 4096;
    for (size_t i = 0; i < bytes; i += page) b[i] = b[i];
    b[bytes - 1] = b[bytes - 1];
    c.prefaultedBytes += bytes;
#ifdef _WIN32
    if (VirtualLock (p, bytes)) { c.lockedBytes += bytes; return true; }
    ++c.lockFailures;
    return false;
#else
    return false;
#endif
}

// Pre-touch only (memory that is freed later, e.g. graph structures): brings pages back before the audio thread needs them.
inline void prefaultMemory (const void* p, size_t bytes) noexcept
{
    if (p == nullptr || bytes == 0) return;
    const volatile unsigned char* b = (const volatile unsigned char*) p;
    unsigned char sink = 0;
    for (size_t i = 0; i < bytes; i += 4096) sink ^= b[i];
    sink ^= b[bytes - 1];
    (void) sink;
    rtMemoryCounters().prefaultedBytes += bytes;
}
} // namespace mmrt
