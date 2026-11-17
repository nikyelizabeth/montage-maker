// Service-side glue for disk-streamed sampler samples (protocol 42). Plain C++17, no JUCE: Main.cpp only forwards to it.
// The service never opens media files or holds keys: main decodes each streamed sample once into its own cache and answers
// block asks over the pipe. Flow per clip handle:
//   streamClip {handle, frames, headFrames}  -> declare(): main then streams the head into the ClipStore (loadClip-sized head,
//                                               binary chunks, endClip) exactly like a normal clip
//   sampler zone references the handle      -> sampleFor(): first use registers one StreamedSample (head copied from the ClipBuf)
//   reader thread misses a block            -> Ask queued here; the control loop drains it as a `streamNeed` event
//   main answers (binary chunk, flags = 1)  -> answer() -> BlockPool::complete()
//   unloadClip                               -> forget(): removes the sample from the pool; a source still holding it reads
//                                               misses (underruns), never freed memory, because the source pins it
// Threads: every method is control-thread only except Source::request (reader thread, non-blocking). The ask queue has its own
// mutex, never held while taking the pool mutex, so the lock order is always pool -> queue.
#pragma once
#include "RtEngine.h"
#include "SampleStream.h"

#include <exception>
#include <functional>
#include <map>

namespace mmstream
{
constexpr int64_t kMinBudgetBytes = (int64_t) 4 * 1024 * 1024;           // 128 blocks
constexpr int64_t kMaxBudgetBytes = (int64_t) 4 * 1024 * 1024 * 1024;    // 4 GiB (the largest UI choice, sampleStreamBudget.ts)
constexpr int64_t kDefaultBudgetBytes = (int64_t) 512 * 1024 * 1024;
constexpr int64_t kMaxHeadFrames = (int64_t) kBlockFrames * 64;           // ~5.5 s at 48 kHz, 2 MiB per sample
constexpr size_t kMaxQueuedAsks = 256;

class StreamBroker
{
public:
    struct Ask { uint32_t handle; int64_t frame, frames; };
    struct Stats { int64_t budgetBytes = 0; int samples = 0, inFlight = 0; uint32_t loaded = 0, evicted = 0, starved = 0, failures = 0; };

    // Fixes the RAM budget. Only before the pool exists (the audio thread may hold the pool pointer for the life of the service).
    std::string setBudget (int64_t bytes)
    {
        if (pool) return "stream budget is fixed once streaming started";
        if (bytes < kMinBudgetBytes || bytes > kMaxBudgetBytes) return "stream budget out of range";
        budget = bytes;
        return {};
    }

    // Announces a streamed clip. The head (min(frames, headFrames rounded up to whole blocks)) is loaded into `store` under the
    // same handle by the caller's normal loadClip path; headCapacity() tells the caller its size.
    std::string declare (uint32_t handle, int64_t frames, int64_t headFrames)
    {
        if (handle < 1) return "bad clip handle";
        if (frames < 1 || frames > kMaxSampleFrames) return "stream length out of range";
        if (headFrames < 1 || headFrames > kMaxHeadFrames) return "stream head out of range";
        if (entries.count (handle)) return "clip handle already loaded";
        Entry e;
        e.frames = frames;
        e.head = std::min<int64_t> (frames, (headFrames + kBlockFrames - 1) / kBlockFrames * kBlockFrames);
        entries.emplace (handle, std::move (e));
        return {};
    }
    bool isStreamed (uint32_t handle) const { return entries.count (handle) != 0; }
    int64_t headCapacity (uint32_t handle) const { auto it = entries.find (handle); return it == entries.end() ? 0 : it->second.head; }

    // Control thread. Creates the pool for `bytes`; may throw (std::bad_alloc, std::system_error). Replaceable by tests.
    std::function<std::unique_ptr<BlockPool> (int64_t)> makePool = [] (int64_t bytes) { return std::make_unique<BlockPool> (bytes); };

    // The pool the engine advances once per audio callback; null until the first streamed sample is used.
    BlockPool* poolPtr() const noexcept { return pool.get(); }

    // The sample for a zone. `headBuf` is the ClipBuf holding the head (must be complete). First use creates the pool and the sample.
    std::shared_ptr<StreamedSample> sampleFor (uint32_t handle, const std::shared_ptr<mmrt::ClipBuf>& headBuf, std::string& error)
    {
        error.clear();
        auto it = entries.find (handle);
        if (it == entries.end()) { error = "clip is not streamed"; return {}; }
        Entry& e = it->second;
        if (e.sample) return e.sample;
        if (! headBuf || headBuf->length.load() < e.head) { error = "streamed clip head not loaded"; return {}; }
        for (int64_t p = 0; p < (e.head + mmrt::kPageFrames - 1) / mmrt::kPageFrames; ++p)
            if (! headBuf->pageReady (p) && p * mmrt::kPageFrames < headBuf->length.load()) { error = "streamed clip head not loaded"; return {}; }
        if (! pool)
        {
            // The whole budget (up to kMaxBudgetBytes) is allocated here at once; a machine short of memory must get an error
            // reply, not a terminated service (bad_alloc, or system_error when the reader thread cannot start).
            try { pool = makePool (budget); }
            catch (const std::exception&) { pool.reset(); }
            if (! pool) { error = "not enough memory for the stream budget"; return {}; }
        }
        auto s = StreamedSample::create (*pool, std::unique_ptr<BlockSource> (new Source (*this, handle)), e.frames, error);
        if (! s) return {};
        error = pool->add (s, e.head, headBuf->data.data(), headBuf->length.load());
        if (! error.empty()) return {};
        e.sample = s;
        return s;
    }

    // Drops the stream entry; the pool releases the sample's blocks (a source still holding it plays misses as underruns).
    void forget (uint32_t handle)
    {
        auto it = entries.find (handle);
        if (it == entries.end()) return;
        if (it->second.sample && pool) pool->remove (it->second.sample);
        entries.erase (it);
        dropAsks (handle);
    }
    void forgetAll() { while (! entries.empty()) forget (entries.begin()->first); }

    // Answer from main (binary chunk flags = 1). "" or why it was refused; an answer for no outstanding ask is ignored ("").
    std::string answer (uint32_t handle, int64_t frame, int64_t frames, const float* interleaved)
    {
        auto it = entries.find (handle);
        if (it == entries.end() || ! it->second.sample || ! pool) return "unknown streamed clip";
        pool->complete (it->second.sample.get(), frame, frames, interleaved);
        return {};
    }

    // Control loop: asks to send to main as `streamNeed` events (oldest first).
    void drainAsks (std::vector<Ask>& out)
    {
        std::lock_guard<std::mutex> l (qm);
        out.insert (out.end(), queue.begin(), queue.end());
        queue.clear();
    }
    bool busy() const { return pool && pool->inFlight() > 0; }

    Stats stats() const
    {
        Stats s;
        s.budgetBytes = pool ? pool->budgetBytes() : budget;
        for (const auto& e : entries) s.samples += e.second.sample != nullptr;
        if (pool)
        {
            s.inFlight = pool->inFlight(); s.loaded = pool->loadedBlocks(); s.evicted = pool->evictedBlocks();
            s.starved = pool->starvedRequests(); s.failures = pool->readFailures();
        }
        return s;
    }

    ~StreamBroker() { forgetAll(); } // the pool (declared first) dies after the samples are removed

private:
    // Reader thread, non-blocking: queues the ask for the control loop.
    struct Source final : BlockSource
    {
        StreamBroker& b; uint32_t handle;
        Source (StreamBroker& br, uint32_t h) : b (br), handle (h) {}
        bool request (int64_t frame, int64_t frames) noexcept override
        {
            std::lock_guard<std::mutex> l (b.qm);
            if (b.queue.size() >= kMaxQueuedAsks) return false;
            b.queue.push_back ({ handle, frame, frames });
            return true;
        }
    };
    struct Entry { int64_t frames = 0, head = 0; std::shared_ptr<StreamedSample> sample; };
    void dropAsks (uint32_t handle)
    {
        std::lock_guard<std::mutex> l (qm);
        queue.erase (std::remove_if (queue.begin(), queue.end(), [&] (const Ask& a) { return a.handle == handle; }), queue.end());
    }

    std::unique_ptr<BlockPool> pool;
    int64_t budget = kDefaultBudgetBytes;
    std::map<uint32_t, Entry> entries;
    std::mutex qm;
    std::vector<Ask> queue;
};
}
