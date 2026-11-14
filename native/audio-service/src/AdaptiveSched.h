// AE-2 Adaptive Audio Scheduling: PROTOTYPE, not wired into RtEngine and not built unless -DMM_ADAPTIVE_SCHED=ON.
// Design: docs/spec/2026-11-13-adaptive-audio-scheduling.md. Plain C++17, no JUCE.
//
// A PreLane renders one playback-only track (clips + insert chain, no live input) ahead of the playhead in large blocks on a
// worker thread into a lock-free stereo ring. The audio thread only reads the ring (pull) and mixes the result with the
// real-time tracks. If the ring cannot supply a block the caller renders that track itself (a "demotion"); the audio thread
// never waits.
#pragma once

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstdint>
#include <cstring>
#include <functional>
#include <memory>
#include <thread>
#include <vector>

namespace mmas
{

// Thread: worker thread (never the audio thread). Renders n frames starting at absolute frame `pos` into L/R.
// Must be a pure function of (pos, track state): deterministic for the same input, whatever block size it is called with.
using RenderFn = std::function<void (int64_t pos, float* L, float* R, int n)>;

struct LaneStats
{
    std::atomic<uint64_t> blocksRendered { 0 };
    std::atomic<uint64_t> pulls { 0 };
    std::atomic<uint64_t> underruns { 0 }; // pulls the ring could not supply (the caller demoted the lane to real time)
    std::atomic<int64_t>  minAheadFrames { INT64_MAX }; // smallest lead of the worker over the consumer seen at a pull
};

class PreLane
{
public:
    // capacityFrames: power of two and a multiple of blockFrames (each rendered block is then contiguous in the ring).
    PreLane (RenderFn fn, uint32_t capacityFrames, int blockFrames)
        : render (std::move (fn)), cap (capacityFrames), mask (capacityFrames - 1), block (blockFrames),
          l (capacityFrames), r (capacityFrames) {}

    ~PreLane() { stop(); }

    // Control thread, only while the audio thread is not pulling this lane (seek = stop + start).
    void start (int64_t pos)
    {
        stop();
        base = pos;
        readPos.store (pos, std::memory_order_relaxed);
        writePos.store (pos, std::memory_order_relaxed);
        running.store (true, std::memory_order_release);
        worker = std::thread ([this] { run(); });
    }

    void stop()
    {
        running.store (false, std::memory_order_release);
        if (worker.joinable()) worker.join();
    }

    // Audio thread, wait-free: copies n frames at absolute frame `pos` (must equal the previous pos + n, or the start).
    // false = not ready: the output is untouched and the caller renders this track in real time.
    bool pull (int64_t pos, float* outL, float* outR, int n)
    {
        stats.pulls.fetch_add (1, std::memory_order_relaxed);
        const int64_t w = writePos.load (std::memory_order_acquire);
        const int64_t rd = readPos.load (std::memory_order_relaxed);
        if (pos != rd || pos + n > w) { stats.underruns.fetch_add (1, std::memory_order_relaxed); return false; }
        const int64_t ahead = w - (pos + n);
        if (ahead < stats.minAheadFrames.load (std::memory_order_relaxed)) stats.minAheadFrames.store (ahead, std::memory_order_relaxed);
        for (int i = 0; i < n; ++i)
        {
            const uint32_t k = (uint32_t) (pos + i - base) & mask;
            outL[i] = l[k];
            outR[i] = r[k];
        }
        readPos.store (pos + n, std::memory_order_release); // frees the slots for the worker
        return true;
    }

    // Audio thread: lets a demoted lane stay in step while the caller renders it itself, so a later re-promotion can resume.
    int64_t consumed() const { return readPos.load (std::memory_order_relaxed); }
    int64_t rendered() const { return writePos.load (std::memory_order_acquire); }

    LaneStats stats;

private:
    void run()
    {
        while (running.load (std::memory_order_acquire))
        {
            const int64_t w = writePos.load (std::memory_order_relaxed);
            const int64_t rd = readPos.load (std::memory_order_acquire);
            if (w + block - rd > (int64_t) cap) { std::this_thread::sleep_for (std::chrono::microseconds (150)); continue; }
            const uint32_t k = (uint32_t) (w - base) & mask;
            render (w, l.data() + k, r.data() + k, block);
            stats.blocksRendered.fetch_add (1, std::memory_order_relaxed);
            writePos.store (w + block, std::memory_order_release);
        }
    }

    RenderFn render;
    const uint32_t cap, mask;
    const int block;
    std::vector<float> l, r;
    int64_t base = 0;
    alignas (64) std::atomic<int64_t> readPos { 0 };
    alignas (64) std::atomic<int64_t> writePos { 0 };
    std::atomic<bool> running { false };
    std::thread worker;
};

} // namespace mmas
