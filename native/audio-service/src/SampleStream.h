// Disk-streaming sample core for the sampler (dormant: no Main/protocol/UI consumer yet).
// A StreamedSample keeps a permanently resident preload head and pulls the rest in fixed blocks through a background reader
// thread into a budgeted BlockPool. Plain C++17, no JUCE, no Electron.
//
// Threads
//   audio   : StreamedSample::frames / prefetch and BlockPool::advance. Wait-free: atomic loads/stores only, no allocation,
//             no locks, no I/O. A block that is not resident reads as "missing" (the caller outputs silence and counts an underrun).
//   reader  : BlockPool's own thread. Owns all FrameReader calls (file / decrypting reader) and all block (re)assignment.
//   control : add / remove samples, preloadHead, budget queries. Takes the pool mutex, which the reader holds while it reads ONE
//             block (<= kBlockFrames), so control calls wait for at most one block read; the audio thread never takes that mutex.
//
// Eviction safety: a block is unpublished (slot = -1, seq_cst) and parked until the audio epoch (advance(), called once per
// audio callback by the engine) has moved past the epoch observed after unpublishing. Any audio call that could still hold the
// old pointer has ended by then, so the storage is never rewritten under a reading voice. While the audio device is stopped
// the epoch does not move; control calls quiesce() to release parked blocks.
// Protected media: the reader is the only place that touches the source; an encrypted sample is read through a decrypting
// FrameReader (later checkpoint) and only decoded float blocks live in pool RAM, wiped when the pool dies or a block is reused.
#pragma once
#include <atomic>
#include <algorithm>
#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <cstring>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

namespace mmstream
{
constexpr int kBlockFrames = 4096;                    // stereo float32 => 32 KiB per block
constexpr size_t kBlockFloats = (size_t) kBlockFrames * 2;
constexpr int64_t kBlockBytes = (int64_t) kBlockFloats * (int64_t) sizeof (float);
constexpr int64_t kMaxSampleFrames = (int64_t) 48000 * 3600; // one hour; far above any instrument sample

// Source of decoded interleaved stereo float frames. Called only from the reader thread (and from preloadHead on control).
class FrameReader
{
public:
    virtual ~FrameReader() = default;
    // Fills up to `frames` frames starting at `frame`; returns the number written (< frames only at the end or on a failure).
    virtual int64_t read (int64_t frame, int64_t frames, float* interleavedStereo) noexcept = 0;
};

class StreamedSample;

class BlockPool
{
public:
    // budgetBytes is the whole sampler RAM budget: heads and streamed blocks both come out of it.
    explicit BlockPool (int64_t budgetBytes, int pollMs = 2)
        : nBlocks ((int) std::max<int64_t> (0, std::min<int64_t> (budgetBytes / kBlockBytes, 1 << 20))), poll (pollMs),
          storage ((size_t) nBlocks * kBlockFloats, 0.0f), meta ((size_t) nBlocks)
    {
        for (int i = nBlocks - 1; i >= 0; --i) freeList.push_back (i);
        thread = std::thread ([this] { run(); });
    }
    ~BlockPool()
    {
        { std::lock_guard<std::mutex> l (m); stopping = true; }
        wake.notify_all();
        thread.join();
        wipe();
    }
    BlockPool (const BlockPool&) = delete;
    BlockPool& operator= (const BlockPool&) = delete;

    // Audio thread, once per audio callback (before any source renders).
    void advance() noexcept { epoch.fetch_add (1, std::memory_order_seq_cst); }
    uint64_t currentEpoch() const noexcept { return epoch.load (std::memory_order_seq_cst); }

    // Control thread. Quiesce when the audio device is stopped (no audio call can hold a block pointer).
    void quiesce()
    {
        std::lock_guard<std::mutex> l (m);
        for (auto& p : parked) { freeList.push_back (p.block); }
        parked.clear();
    }

    int totalBlocks() const noexcept { return nBlocks; }
    int freeBlocks() const { std::lock_guard<std::mutex> l (m); return (int) freeList.size() + (int) parked.size(); }
    int64_t budgetBytes() const noexcept { return (int64_t) nBlocks * kBlockBytes; }
    uint32_t loadedBlocks() const noexcept { return loaded.load (std::memory_order_relaxed); }
    uint32_t evictedBlocks() const noexcept { return evicted.load (std::memory_order_relaxed); }
    uint32_t starvedRequests() const noexcept { return starved.load (std::memory_order_relaxed); }
    uint32_t readFailures() const noexcept { return failures.load (std::memory_order_relaxed); }

    // Control thread. Registers a sample and reads its head synchronously. Returns "" or the refusal reason.
    std::string add (std::shared_ptr<StreamedSample> s, int64_t headFrames);
    // Control thread. Frees every block of the sample; afterwards no slot of it is published.
    void remove (const std::shared_ptr<StreamedSample>& s);

private:
    friend class StreamedSample;
    struct Meta { StreamedSample* owner = nullptr; int index = 0; bool pinned = false; std::atomic<uint64_t> lastUse { 0 }; };
    struct Parked { int block; uint64_t epoch; };

    float* data (int block) noexcept { return storage.data() + (size_t) block * kBlockFloats; }
    void stamp (int block) noexcept { meta[(size_t) block].lastUse.store (epoch.load (std::memory_order_relaxed), std::memory_order_relaxed); }

    void wipe() noexcept
    {
        volatile float* p = storage.data();
        for (size_t i = 0, n = storage.size(); i < n; ++i) p[i] = 0.0f;
    }
    void reclaimParked() // lock held
    {
        const uint64_t now = epoch.load (std::memory_order_seq_cst);
        for (size_t i = 0; i < parked.size();)
        {
            if (now > parked[i].epoch) { freeList.push_back (parked[i].block); parked[i] = parked.back(); parked.pop_back(); }
            else ++i;
        }
    }
    int takeBlock (bool allowEvict) // lock held; -1 when none is available right now
    {
        reclaimParked();
        if (! freeList.empty()) { const int b = freeList.back(); freeList.pop_back(); return b; }
        if (! allowEvict) return -1;
        // evict the least recently used unpinned block that was not touched in the current or previous audio call
        const uint64_t now = epoch.load (std::memory_order_seq_cst);
        int victim = -1; uint64_t best = ~0ull;
        for (int i = 0; i < nBlocks; ++i)
        {
            auto& mt = meta[(size_t) i];
            if (mt.owner == nullptr || mt.pinned) continue;
            const uint64_t lu = mt.lastUse.load (std::memory_order_relaxed);
            if (lu + 2 > now) continue;
            if (lu < best) { best = lu; victim = i; }
        }
        if (victim < 0) return -1;
        unpublish (victim);
        evicted.fetch_add (1, std::memory_order_relaxed);
        return -1; // the block becomes free once the epoch advances; the request stays wanted and is retried next poll
    }
    void unpublish (int block); // lock held (defined after StreamedSample)
    void run();

    const int nBlocks;
    const int poll;
    std::vector<float> storage;
    std::vector<Meta> meta;
    mutable std::mutex m;
    std::condition_variable wake;
    std::vector<int> freeList;
    std::vector<Parked> parked;
    std::vector<std::shared_ptr<StreamedSample>> samples;
    std::atomic<uint64_t> epoch { 1 };
    std::atomic<uint32_t> loaded { 0 }, evicted { 0 }, starved { 0 }, failures { 0 };
    bool stopping = false;
    std::thread thread;
};

class StreamedSample
{
public:
    // Control thread. `length` frames of stereo audio behind `reader`.
    static std::shared_ptr<StreamedSample> create (BlockPool& pool, std::unique_ptr<FrameReader> reader, int64_t length, std::string& error)
    {
        error.clear();
        if (! reader) { error = "sampler has no sample"; return {}; }
        if (length < 1 || length > kMaxSampleFrames) { error = "sampler sample length out of range"; return {}; }
        return std::shared_ptr<StreamedSample> (new StreamedSample (pool, std::move (reader), length));
    }

    int64_t length() const noexcept { return len; }
    int64_t headFrames() const noexcept { return head; }
    uint32_t underrunCount() const noexcept { return underruns.load (std::memory_order_relaxed); }
    int residentBlocks() const noexcept
    {
        int c = 0;
        for (int64_t b = 0; b < nBlocksOf; ++b) c += slot[(size_t) b].load (std::memory_order_relaxed) >= 0;
        return c;
    }
    bool resident (int64_t frame) const noexcept
    {
        return frame >= 0 && frame < len && slot[(size_t) (frame / kBlockFrames)].load (std::memory_order_acquire) >= 0;
    }

    // Audio thread, wait-free. Pointer to the interleaved stereo frame `frame` and the contiguous frames available from it,
    // or null (and avail = 0) when that block is not resident yet; a miss also asks the reader for it.
    const float* frames (int64_t frame, int64_t& avail) noexcept
    {
        avail = 0;
        if (frame < 0 || frame >= len) return nullptr;
        const int64_t b = frame / kBlockFrames;
        const int s = slot[(size_t) b].load (std::memory_order_seq_cst);
        if (s < 0) { wanted[(size_t) b].store (1, std::memory_order_relaxed); return nullptr; }
        pool.stamp (s);
        const int64_t start = b * kBlockFrames;
        avail = std::min<int64_t> (start + kBlockFrames, len) - frame;
        return pool.data (s) + (size_t) (frame - start) * 2;
    }
    // Audio thread, wait-free. Requests the blocks covering [from, from + ahead) that are not resident.
    void prefetch (int64_t from, int64_t ahead) noexcept
    {
        if (ahead < 1 || from >= len) return;
        const int64_t a = std::max<int64_t> (0, from), z = std::min<int64_t> (len - 1, from + ahead - 1);
        for (int64_t b = a / kBlockFrames; b <= z / kBlockFrames; ++b)
            if (slot[(size_t) b].load (std::memory_order_relaxed) < 0) wanted[(size_t) b].store (1, std::memory_order_relaxed);
    }
    void countUnderrun() noexcept { underruns.fetch_add (1, std::memory_order_relaxed); }

private:
    friend class BlockPool;
    StreamedSample (BlockPool& p, std::unique_ptr<FrameReader> r, int64_t l)
        : pool (p), reader (std::move (r)), len (l), nBlocksOf ((l + kBlockFrames - 1) / kBlockFrames),
          slot (new std::atomic<int32_t>[(size_t) nBlocksOf]), wanted (new std::atomic<uint8_t>[(size_t) nBlocksOf])
    {
        for (int64_t i = 0; i < nBlocksOf; ++i) { slot[(size_t) i].store (-1, std::memory_order_relaxed); wanted[(size_t) i].store (0, std::memory_order_relaxed); }
    }
    BlockPool& pool;
    std::unique_ptr<FrameReader> reader;
    const int64_t len, nBlocksOf;
    int64_t head = 0;
    std::unique_ptr<std::atomic<int32_t>[]> slot;
    std::unique_ptr<std::atomic<uint8_t>[]> wanted;
    std::atomic<uint32_t> underruns { 0 };
    bool registered = false;
};

inline std::string BlockPool::add (std::shared_ptr<StreamedSample> s, int64_t headFrames)
{
    if (! s || s->registered) return "sampler sample already added";
    std::lock_guard<std::mutex> l (m);
    const int64_t headBlocks = (std::min<int64_t> (std::max<int64_t> (headFrames, 1), s->len) + kBlockFrames - 1) / kBlockFrames;
    std::vector<int> got;
    for (int64_t b = 0; b < headBlocks; ++b)
    {
        const int blk = takeBlock (false);
        if (blk < 0)
        {
            for (int g : got) { meta[(size_t) g].owner = nullptr; s->slot[(size_t) meta[(size_t) g].index].store (-1); freeList.push_back (g); }
            return "sampler memory limit reached";
        }
        const int64_t start = b * kBlockFrames, n = std::min<int64_t> (kBlockFrames, s->len - start);
        std::fill_n (data (blk), kBlockFloats, 0.0f);
        const int64_t r = s->reader->read (start, n, data (blk));
        if (r < n) { freeList.push_back (blk); for (int g : got) { meta[(size_t) g].owner = nullptr; s->slot[(size_t) meta[(size_t) g].index].store (-1); freeList.push_back (g); } return "sampler sample could not be read"; }
        auto& mt = meta[(size_t) blk];
        mt.owner = s.get(); mt.index = (int) b; mt.pinned = true; mt.lastUse.store (0, std::memory_order_relaxed);
        s->slot[(size_t) b].store (blk, std::memory_order_seq_cst);
        got.push_back (blk);
    }
    s->head = std::min<int64_t> (headBlocks * kBlockFrames, s->len);
    s->registered = true;
    samples.push_back (std::move (s));
    return {};
}

inline void BlockPool::unpublish (int block)
{
    auto& mt = meta[(size_t) block];
    mt.owner->slot[(size_t) mt.index].store (-1, std::memory_order_seq_cst);
    mt.owner->wanted[(size_t) mt.index].store (0, std::memory_order_relaxed);
    mt.owner = nullptr; mt.pinned = false;
    parked.push_back ({ block, epoch.load (std::memory_order_seq_cst) });
}

inline void BlockPool::remove (const std::shared_ptr<StreamedSample>& s)
{
    std::lock_guard<std::mutex> l (m);
    for (int i = 0; i < nBlocks; ++i)
        if (meta[(size_t) i].owner == s.get()) unpublish (i);
    samples.erase (std::remove (samples.begin(), samples.end(), s), samples.end());
    s->registered = false;
}

inline void BlockPool::run()
{
    std::unique_lock<std::mutex> l (m);
    while (! stopping)
    {
        bool worked = false;
        for (size_t si = 0; si < samples.size() && ! stopping; ++si)
        {
            StreamedSample& s = *samples[si];
            for (int64_t b = 0; b < s.nBlocksOf; ++b)
            {
                if (! s.wanted[(size_t) b].load (std::memory_order_relaxed)) continue;
                if (s.slot[(size_t) b].load (std::memory_order_relaxed) >= 0) { s.wanted[(size_t) b].store (0, std::memory_order_relaxed); continue; }
                const int blk = takeBlock (true);
                if (blk < 0) { starved.fetch_add (1, std::memory_order_relaxed); break; } // stays wanted; retried next poll
                const int64_t start = b * kBlockFrames, n = std::min<int64_t> (kBlockFrames, s.len - start);
                std::fill_n (data (blk), kBlockFloats, 0.0f);
                const int64_t r = s.reader->read (start, n, data (blk));
                s.wanted[(size_t) b].store (0, std::memory_order_relaxed);
                if (r < n) { freeList.push_back (blk); failures.fetch_add (1, std::memory_order_relaxed); continue; }
                auto& mt = meta[(size_t) blk];
                mt.owner = &s; mt.index = (int) b; mt.pinned = false;
                mt.lastUse.store (epoch.load (std::memory_order_relaxed), std::memory_order_relaxed);
                s.slot[(size_t) b].store (blk, std::memory_order_seq_cst);
                loaded.fetch_add (1, std::memory_order_relaxed);
                worked = true;
            }
        }
        if (! worked) wake.wait_for (l, std::chrono::milliseconds (poll));
    }
}
}
