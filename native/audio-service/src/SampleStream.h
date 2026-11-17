// Disk-streaming sample core for the sampler (dormant: no Main/protocol/UI consumer yet).
// A StreamedSample keeps a permanently resident preload head and pulls the rest in fixed blocks through a background reader
// thread into a budgeted BlockPool. Plain C++17, no JUCE, no Electron.
//
// Threads
//   audio   : StreamedSample::frames / prefetch and BlockPool::advance. Wait-free: atomic loads/stores only, no allocation,
//             no locks, no I/O. A block that is not resident reads as "missing" (the caller outputs silence and counts an underrun).
//   reader  : BlockPool's own thread. Owns all FrameReader calls and all block (re)assignment; for a BlockSource sample it only
//             queues asks (non-blocking) and the control thread hands the answers to complete(), so neither thread waits on the other.
//   control : add / remove samples, preloadHead, budget queries. Takes the pool mutex, which the reader holds while it reads ONE
//             block (<= kBlockFrames), so control calls wait for at most one block read; the audio thread never takes that mutex.
//
// Eviction safety: a block is unpublished (slot = -1, seq_cst) and parked until the audio epoch (advance(), called once per
// audio callback by the engine) has moved past the epoch observed after unpublishing. Any audio call that could still hold the
// old pointer has ended by then, so the storage is never rewritten under a reading voice. While the audio device is stopped
// the epoch does not move; control calls quiesce() to release parked blocks.
// Media: the service never opens media files or holds keys. Main decodes (and, for protected media, decrypts) and answers
// BlockSource asks over the pipe; only decoded float blocks live in pool RAM, wiped when the pool dies or a block is reused.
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
// Most blocks one prefetch call marks (bounds the audio thread's walk; at extreme pitch ratios a voice reads only a few frames
// per block, so marking further ahead would ask for blocks it never touches before they are evicted).
constexpr int64_t kMaxPrefetchBlocks = 64;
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

// Asynchronous source: blocks are fetched by another thread (the service control thread asks main over the pipe, because only
// main decodes and decrypts media). request() is called on the reader thread with the pool mutex held, so it must not block:
// it only queues the ask. The answer arrives on the control thread through BlockPool::complete(). Nothing ever waits for an
// answer; an ask unanswered after the pool's timeout is counted as a read failure and asked again if still wanted.
class BlockSource
{
public:
    virtual ~BlockSource() = default;
    // Reader thread, non-blocking. `frame` is block aligned, `frames` <= kBlockFrames. false = cannot queue now (retried later).
    virtual bool request (int64_t frame, int64_t frames) noexcept = 0;
};
constexpr int kMaxInFlight = 64;     // outstanding async asks per pool (64 * 32 KiB = 2 MiB on the wire at most)
constexpr int kInFlightTimeoutMs = 2000;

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

    int inFlight() const { std::lock_guard<std::mutex> l (m); return (int) flights.size(); }

    // Control thread. Registers a sample and loads its head synchronously: copied from `headData` (interleaved stereo, at least
    // the rounded-up head frames or the whole sample; required for a BlockSource sample) or read through its FrameReader.
    // Returns "" or the refusal reason.
    std::string add (std::shared_ptr<StreamedSample> s, int64_t headFrames, const float* headData = nullptr, int64_t headDataFrames = 0);
    // Control thread. Frees every block of the sample (and drops its unanswered asks); afterwards no slot of it is published.
    void remove (const std::shared_ptr<StreamedSample>& s);
    // Control thread. Answer to a BlockSource ask: `data` = `frames` interleaved stereo frames at block-aligned `frame`, or null
    // when main could not read it. Returns false when no such ask is outstanding (late, timed out, removed sample): ignored.
    bool complete (const StreamedSample* s, int64_t frame, int64_t frames, const float* data);

private:
    friend class StreamedSample;
    struct Meta { StreamedSample* owner = nullptr; int index = 0; bool pinned = false; std::atomic<uint64_t> lastUse { 0 }; };
    struct Parked { int block; uint64_t epoch; };
    // An outstanding BlockSource ask; `block` is reserved for it but unpublished, so the audio thread never sees it.
    struct Flight { StreamedSample* owner; int64_t index; int block; std::chrono::steady_clock::time_point at; };
    void publish (StreamedSample& s, int64_t b, int blk, bool pinned); // lock held
    void expireFlights(); // lock held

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
    std::vector<Flight> flights;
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
        return std::shared_ptr<StreamedSample> (new StreamedSample (pool, std::move (reader), nullptr, length));
    }
    // Control thread. `length` frames fetched asynchronously through `source`; the head must be handed to BlockPool::add.
    static std::shared_ptr<StreamedSample> create (BlockPool& pool, std::unique_ptr<BlockSource> source, int64_t length, std::string& error)
    {
        error.clear();
        if (! source) { error = "sampler has no sample"; return {}; }
        if (length < 1 || length > kMaxSampleFrames) { error = "sampler sample length out of range"; return {}; }
        return std::shared_ptr<StreamedSample> (new StreamedSample (pool, nullptr, std::move (source), length));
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
    // Audio thread, wait-free. Requests the blocks covering [from, from + ahead) that are not resident, at most
    // kMaxPrefetchBlocks of them (bounded work per call whatever the pitch ratio).
    void prefetch (int64_t from, int64_t ahead) noexcept
    {
        if (ahead < 1 || from >= len) return;
        const int64_t a = std::max<int64_t> (0, from), z = std::min<int64_t> (len - 1, from + ahead - 1);
        const int64_t first = a / kBlockFrames, last = std::min<int64_t> (z / kBlockFrames, first + kMaxPrefetchBlocks - 1);
        for (int64_t b = first; b <= last; ++b)
            if (slot[(size_t) b].load (std::memory_order_relaxed) < 0) wanted[(size_t) b].store (1, std::memory_order_relaxed);
    }
    void countUnderrun() noexcept { underruns.fetch_add (1, std::memory_order_relaxed); }

private:
    friend class BlockPool;
    StreamedSample (BlockPool& p, std::unique_ptr<FrameReader> r, std::unique_ptr<BlockSource> src, int64_t l)
        : pool (p), reader (std::move (r)), source (std::move (src)), len (l), nBlocksOf ((l + kBlockFrames - 1) / kBlockFrames),
          slot (new std::atomic<int32_t>[(size_t) nBlocksOf]), wanted (new std::atomic<uint8_t>[(size_t) nBlocksOf]),
          asked ((size_t) nBlocksOf, 0)
    {
        for (int64_t i = 0; i < nBlocksOf; ++i) { slot[(size_t) i].store (-1, std::memory_order_relaxed); wanted[(size_t) i].store (0, std::memory_order_relaxed); }
    }
    BlockPool& pool;
    std::unique_ptr<FrameReader> reader;  // exactly one of reader / source is set
    std::unique_ptr<BlockSource> source;
    const int64_t len, nBlocksOf;
    int64_t head = 0;
    std::unique_ptr<std::atomic<int32_t>[]> slot;
    std::unique_ptr<std::atomic<uint8_t>[]> wanted;
    std::vector<uint8_t> asked; // pool mutex: an async ask for the block is outstanding
    std::atomic<uint32_t> underruns { 0 };
    bool registered = false;
};

inline std::string BlockPool::add (std::shared_ptr<StreamedSample> s, int64_t headFrames, const float* headData, int64_t headDataFrames)
{
    if (! s || s->registered) return "sampler sample already added";
    std::lock_guard<std::mutex> l (m);
    const int64_t headBlocks = (std::min<int64_t> (std::max<int64_t> (headFrames, 1), s->len) + kBlockFrames - 1) / kBlockFrames;
    if (headData == nullptr && ! s->reader) return "sampler sample head missing";
    if (headData != nullptr && headDataFrames < std::min<int64_t> (headBlocks * kBlockFrames, s->len)) return "sampler sample head too short";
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
        int64_t r = n;
        if (headData != nullptr) std::memcpy (data (blk), headData + (size_t) start * 2, sizeof (float) * (size_t) n * 2);
        else r = s->reader->read (start, n, data (blk));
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
    // Unanswered asks: their blocks were never published, so no audio call can hold them; free them at once. A late answer
    // finds no flight and is ignored.
    for (size_t i = 0; i < flights.size();)
    {
        if (flights[i].owner == s.get()) { freeList.push_back (flights[i].block); flights[i] = flights.back(); flights.pop_back(); }
        else ++i;
    }
    std::fill (s->asked.begin(), s->asked.end(), (uint8_t) 0);
    samples.erase (std::remove (samples.begin(), samples.end(), s), samples.end());
    s->registered = false;
}

inline void BlockPool::publish (StreamedSample& s, int64_t b, int blk, bool pinned)
{
    auto& mt = meta[(size_t) blk];
    mt.owner = &s; mt.index = (int) b; mt.pinned = pinned;
    mt.lastUse.store (epoch.load (std::memory_order_relaxed), std::memory_order_relaxed);
    s.slot[(size_t) b].store (blk, std::memory_order_seq_cst);
    loaded.fetch_add (1, std::memory_order_relaxed);
}

inline void BlockPool::expireFlights()
{
    const auto now = std::chrono::steady_clock::now();
    for (size_t i = 0; i < flights.size();)
    {
        if (now - flights[i].at < std::chrono::milliseconds (kInFlightTimeoutMs)) { ++i; continue; }
        flights[i].owner->asked[(size_t) flights[i].index] = 0;
        freeList.push_back (flights[i].block);
        failures.fetch_add (1, std::memory_order_relaxed);
        flights[i] = flights.back(); flights.pop_back();
    }
}

inline bool BlockPool::complete (const StreamedSample* s, int64_t frame, int64_t frames, const float* src)
{
    std::lock_guard<std::mutex> l (m);
    if (s == nullptr || frame < 0 || frame % kBlockFrames != 0 || frame >= s->len) return false;
    const int64_t b = frame / kBlockFrames;
    auto it = std::find_if (flights.begin(), flights.end(), [&] (const Flight& f) { return f.owner == s && f.index == b; });
    if (it == flights.end()) return false;
    const Flight f = *it;
    *it = flights.back(); flights.pop_back();
    f.owner->asked[(size_t) b] = 0;
    const int64_t n = std::min<int64_t> (kBlockFrames, s->len - frame);
    if (src == nullptr || frames != n) { freeList.push_back (f.block); failures.fetch_add (1, std::memory_order_relaxed); return true; }
    std::fill_n (data (f.block), kBlockFloats, 0.0f);
    std::memcpy (data (f.block), src, sizeof (float) * (size_t) n * 2);
    publish (*f.owner, b, f.block, false);
    return true;
}

inline void BlockPool::run()
{
    std::unique_lock<std::mutex> l (m);
    while (! stopping)
    {
        bool worked = false;
        expireFlights();
        for (size_t si = 0; si < samples.size() && ! stopping; ++si)
        {
            StreamedSample& s = *samples[si];
            for (int64_t b = 0; b < s.nBlocksOf; ++b)
            {
                if (! s.wanted[(size_t) b].load (std::memory_order_relaxed)) continue;
                if (s.slot[(size_t) b].load (std::memory_order_relaxed) >= 0 || s.asked[(size_t) b]) { s.wanted[(size_t) b].store (0, std::memory_order_relaxed); continue; }
                if (s.source && (int) flights.size() >= kMaxInFlight) break; // stays wanted; asked once answers come back
                const int blk = takeBlock (true);
                if (blk < 0) { starved.fetch_add (1, std::memory_order_relaxed); break; } // stays wanted; retried next poll
                const int64_t start = b * kBlockFrames, n = std::min<int64_t> (kBlockFrames, s.len - start);
                if (s.source)
                {
                    if (! s.source->request (start, n)) { freeList.push_back (blk); break; } // queue full: retried next poll
                    s.asked[(size_t) b] = 1;
                    flights.push_back ({ &s, b, blk, std::chrono::steady_clock::now() });
                    s.wanted[(size_t) b].store (0, std::memory_order_relaxed);
                    continue;
                }
                std::fill_n (data (blk), kBlockFloats, 0.0f);
                const int64_t r = s.reader->read (start, n, data (blk));
                s.wanted[(size_t) b].store (0, std::memory_order_relaxed);
                if (r < n) { freeList.push_back (blk); failures.fetch_add (1, std::memory_order_relaxed); continue; }
                publish (s, b, blk, false);
                worked = true;
            }
        }
        if (! worked) wake.wait_for (l, std::chrono::milliseconds (poll));
    }
}
}
