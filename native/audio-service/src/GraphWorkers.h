// DAW-MC2: worker pool for the multicore mixer graph (design: docs/spec/2026-11-11-multicore-audio-graph.md, section 8a).
//
// N threads that take part in mmrt::Engine's parallel graph runs. Created and destroyed on the control thread only, and only
// while the engine is not driven (Engine::setWorkerHost). Each worker waits on its own auto-reset event (POSIX: semaphore); the
// audio thread's wake() only posts them (never blocks). A woken worker calls Engine::mcWork, which claims nodes of the current run
// and returns as soon as the run is over; a worker that wakes late finds nothing to claim. Workers register with MMCSS "Pro Audio"
// like the device thread (RtThread.h), and keep flush-to-zero per run (Engine::mcWork).
#pragma once

#include "RtEngine.h"
#include "RtThread.h"

#include <algorithm>
#include <atomic>
#include <memory>
#include <thread>
#include <vector>

#ifdef _WIN32
 #ifndef NOMINMAX
  #define NOMINMAX
 #endif
 #include <windows.h>
#else
 #include <semaphore.h>
#endif

namespace mmrt
{
class GraphWorkers final : public WorkerHost
{
public:
    // Control thread. Starts up to `n` threads (clamped to kMaxWorkers); fewer when an event or a thread cannot be created
    // (count() says how many run; 0 = the engine stays single-threaded).
    GraphWorkers (Engine& e, int n, bool rtPriority = true) : engine (e)
    {
        n = std::clamp (n, 0, kMaxWorkers);
        for (int w = 0; w < n; ++w)
        {
            auto wk = std::make_unique<Wake>();
            if (! wk->ok()) break;
            wakes.push_back (std::move (wk));
        }
        for (int w = 0; w < (int) wakes.size(); ++w)
        {
            try { threads.emplace_back ([this, w, rtPriority] { loop (w, rtPriority); }); }
            catch (...) { break; }
        }
        started.store ((int) threads.size(), std::memory_order_release);
    }
    ~GraphWorkers() override
    {
        quit.store (true, std::memory_order_release);
        for (auto& w : wakes) w->post();
        for (auto& t : threads) if (t.joinable()) t.join();
    }
    GraphWorkers (const GraphWorkers&) = delete;
    GraphWorkers& operator= (const GraphWorkers&) = delete;

    int count() const noexcept override { return started.load (std::memory_order_acquire); }
    void wake() noexcept override
    {
        const int n = count();
        for (int w = 0; w < n; ++w) wakes[(size_t) w]->post();
    }
    // Threads whose real-time priority request was refused (MMCSS and the TIME_CRITICAL fallback both).
    int priorityRefused() const noexcept { return refused.load (std::memory_order_relaxed); }

private:
    class Wake
    {
    public:
#ifdef _WIN32
        Wake() : h (CreateEventW (nullptr, FALSE, FALSE, nullptr)) {}
        ~Wake() { if (h != nullptr) CloseHandle (h); }
        bool ok() const { return h != nullptr; }
        void post() noexcept { SetEvent (h); } // an already-set event stays set: extra wakes never pile up
        void wait() noexcept { WaitForSingleObject (h, INFINITE); }
    private:
        HANDLE h;
#else
        Wake() { okFlag = sem_init (&s, 0, 0) == 0; }
        ~Wake() { if (okFlag) sem_destroy (&s); }
        bool ok() const { return okFlag; }
        void post() noexcept { sem_post (&s); } // stale extra wakes are harmless (the run generation is checked)
        void wait() noexcept { while (sem_wait (&s) != 0) {} }
    private:
        sem_t s;
        bool okFlag = false;
#endif
    };

    void loop (int w, bool rtPriority)
    {
        void* mmcss = nullptr;
        const RtPriority prio = rtPriority ? applyRtPriority (mmcss) : RtPriority::None;
        if (prio == RtPriority::Failed) refused.fetch_add (1, std::memory_order_relaxed);
        for (;;)
        {
            wakes[(size_t) w]->wait();
            if (quit.load (std::memory_order_acquire)) break;
            engine.mcWork (w + 1); // participant 0 is the audio thread
        }
        revertRtPriority (mmcss, prio);
    }

    Engine& engine;
    std::vector<std::unique_ptr<Wake>> wakes;
    std::vector<std::thread> threads;
    std::atomic<bool> quit { false };
    std::atomic<int> started { 0 }, refused { 0 };
};
} // namespace mmrt
