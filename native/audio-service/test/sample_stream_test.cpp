// Tests for src/SampleStream.h (preload head, background block reader, RAM budget, eviction). Plain C++17.
//   mm-sample-stream-test.exe   exit code 0 = all passed
#include "../src/SampleStream.h"
#include "../src/SamplerSource.h"
#include "../src/SampleStreamBroker.h"

#include <cstdio>
#include <cmath>

static int gFailed = 0;
#define CHECK(cond, msg) do { if (! (cond)) { std::printf ("  FAIL: %s (%s:%d)\n", msg, __FILE__, __LINE__); ++gFailed; } } while (0)

using namespace mmstream;

// Deterministic content: L = frame index, R = -frame index (exactly representable below 2^24).
struct RampReader : FrameReader
{
    std::atomic<int>* reads; int64_t total; int delayMs; bool failAfterHead;
    RampReader (std::atomic<int>* r, int64_t t, int d = 0, bool f = false) : reads (r), total (t), delayMs (d), failAfterHead (f) {}
    int64_t read (int64_t frame, int64_t frames, float* out) noexcept override
    {
        if (failAfterHead && frame >= kBlockFrames) return 0;
        if (delayMs) std::this_thread::sleep_for (std::chrono::milliseconds (delayMs));
        if (reads) reads->fetch_add (1);
        const int64_t n = std::min (frames, total - frame);
        for (int64_t i = 0; i < n; ++i) { out[i * 2] = (float) (frame + i); out[i * 2 + 1] = -(float) (frame + i); }
        return n;
    }
};

static bool waitResident (StreamedSample& s, int64_t frame, int ms = 2000)
{
    for (int t = 0; t < ms; ++t) { if (s.resident (frame)) return true; std::this_thread::sleep_for (std::chrono::milliseconds (1)); }
    return false;
}

static void testHeadAndStream()
{
    std::atomic<int> reads { 0 };
    const int64_t len = kBlockFrames * 10 + 100;
    BlockPool pool ((int64_t) 8 * kBlockBytes);
    std::string e;
    auto s = StreamedSample::create (pool, std::make_unique<RampReader> (&reads, len), len, e);
    CHECK (s && e.empty(), "create");
    CHECK (pool.add (s, kBlockFrames + 1).empty(), "add"); // head rounds up to 2 blocks
    CHECK (s->headFrames() == 2 * kBlockFrames, "head rounds to blocks");
    CHECK (reads.load() == 2, "head read synchronously");
    int64_t avail = 0;
    const float* p = s->frames (5, avail);
    CHECK (p && p[0] == 5.0f && p[1] == -5.0f && avail == kBlockFrames - 5, "head frames");
    p = s->frames (kBlockFrames * 5 + 7, avail);
    CHECK (p == nullptr && avail == 0, "tail not resident yet is a miss");
    CHECK (waitResident (*s, kBlockFrames * 5 + 7), "miss is streamed in");
    pool.advance();
    p = s->frames (kBlockFrames * 5 + 7, avail);
    CHECK (p && p[0] == (float) (kBlockFrames * 5 + 7) && avail == kBlockFrames - 7, "streamed frames match");
    s->prefetch (kBlockFrames * 9, kBlockFrames * 5); // clamps at the end; last block is partial
    CHECK (waitResident (*s, len - 1), "prefetch loads the partial last block");
    p = s->frames (len - 1, avail);
    CHECK (p && avail == 1 && p[0] == (float) (len - 1), "partial last block length");
    CHECK (s->frames (len, avail) == nullptr, "past the end");
    pool.remove (s);

    // An extreme pitch ratio asks for a huge span: one call marks at most kMaxPrefetchBlocks blocks.
    std::atomic<int> farReads { 0 };
    const int64_t farLen = kBlockFrames * (kMaxPrefetchBlocks * 3);
    BlockPool big ((int64_t) (kMaxPrefetchBlocks * 3 + 4) * kBlockBytes);
    auto f = StreamedSample::create (big, std::make_unique<RampReader> (&farReads, farLen), farLen, e);
    CHECK (big.add (f, kBlockFrames).empty(), "far add");
    const int before = farReads.load();
    f->prefetch (kBlockFrames, farLen * 25000);
    CHECK (waitResident (*f, kMaxPrefetchBlocks * kBlockFrames), "last capped block loads");
    std::this_thread::sleep_for (std::chrono::milliseconds (50));
    CHECK (farReads.load() - before == (int) kMaxPrefetchBlocks && ! f->resident ((kMaxPrefetchBlocks + 1) * kBlockFrames), "prefetch span capped");
    big.remove (f);
}

static void testBudgetAndEviction()
{
    std::atomic<int> reads { 0 };
    const int64_t len = kBlockFrames * 20;
    BlockPool pool ((int64_t) 6 * kBlockBytes); // 6 blocks in total
    std::string e;
    auto a = StreamedSample::create (pool, std::make_unique<RampReader> (&reads, len), len, e);
    CHECK (pool.add (a, kBlockFrames).empty(), "head a");
    // a second sample whose head cannot fit is refused, leaving the budget intact
    auto big = StreamedSample::create (pool, std::make_unique<RampReader> (&reads, len), len, e);
    CHECK (pool.add (big, kBlockFrames * 6) == "sampler memory limit reached", "head over budget refused");
    CHECK (pool.freeBlocks() == 5, "refused head returns its blocks");
    // stream more blocks than the free pool: eviction of the least recently used must keep making room
    for (int b = 1; b < 14; ++b)
    {
        a->prefetch ((int64_t) b * kBlockFrames, 1);
        bool ok = false;
        for (int t = 0; t < 2000 && ! ok; ++t)
        {
            pool.advance(); // simulate audio callbacks so parked blocks are released and old ones become evictable
            ok = a->resident ((int64_t) b * kBlockFrames);
            if (! ok) std::this_thread::sleep_for (std::chrono::milliseconds (1));
        }
        CHECK (ok, "block streams in under a small budget");
    }
    CHECK (pool.evictedBlocks() > 0, "eviction happened");
    CHECK (a->residentBlocks() <= 6, "never more resident blocks than the budget");
    CHECK (a->resident (0), "head is pinned, never evicted");
    pool.remove (a);
    pool.quiesce();
    CHECK (pool.freeBlocks() == 6, "remove returns every block");
}

static void testFailureAndLifetime()
{
    BlockPool pool ((int64_t) 8 * kBlockBytes);
    std::string e;
    const int64_t len = kBlockFrames * 4;
    auto s = StreamedSample::create (pool, std::make_unique<RampReader> (nullptr, len, 0, true), len, e);
    CHECK (pool.add (s, kBlockFrames).empty(), "add with a failing tail reader");
    int64_t avail = 0;
    s->frames (kBlockFrames * 2, avail);
    for (int t = 0; t < 500 && pool.readFailures() == 0; ++t) std::this_thread::sleep_for (std::chrono::milliseconds (1));
    CHECK (pool.readFailures() > 0, "read failure is counted");
    CHECK (! s->resident (kBlockFrames * 2), "failed block never published");
    s->countUnderrun();
    CHECK (s->underrunCount() == 1, "underrun counter");
    // unreadable head is refused at add
    auto bad = StreamedSample::create (pool, std::make_unique<RampReader> (nullptr, 10), len, e);
    CHECK (pool.add (bad, 1) == "sampler sample could not be read", "unreadable head refused");
    CHECK (StreamedSample::create (pool, std::unique_ptr<FrameReader> (), 10, e) == nullptr && ! e.empty(), "null reader refused");
    CHECK (StreamedSample::create (pool, std::make_unique<RampReader> (nullptr, 1), 0, e) == nullptr, "empty sample refused");
    pool.remove (s);
}

// An "audio thread" hammers frames()/advance() while the reader loads and evicts; every pointer it gets must hold the right data.
static void testConcurrentIntegrity()
{
    const int64_t len = kBlockFrames * 64;
    BlockPool pool ((int64_t) 10 * kBlockBytes, 1);
    std::string e;
    auto s = StreamedSample::create (pool, std::make_unique<RampReader> (nullptr, len), len, e);
    CHECK (pool.add (s, kBlockFrames).empty(), "add");
    std::atomic<bool> stop { false };
    std::atomic<int> bad { 0 }, good { 0 };
    std::thread audio ([&] {
        int64_t pos = 0;
        while (! stop.load())
        {
            pool.advance();
            for (int k = 0; k < 4; ++k)
            {
                int64_t avail = 0;
                s->prefetch (pos, 3 * kBlockFrames);
                const float* p = s->frames (pos, avail);
                if (p)
                {
                    const int64_t n = std::min<int64_t> (avail, 256);
                    for (int64_t i = 0; i < n; ++i)
                        if (p[i * 2] != (float) (pos + i) || p[i * 2 + 1] != -(float) (pos + i)) bad.fetch_add (1);
                    good.fetch_add (1);
                    pos += n;
                    if (pos >= len) pos = (pos * 7) % len;
                }
                else pos = (pos + kBlockFrames * 13) % len; // jump around to force churn
            }
        }
    });
    std::this_thread::sleep_for (std::chrono::milliseconds (600));
    stop.store (true);
    audio.join();
    CHECK (bad.load() == 0, "no torn or stale block was ever read");
    CHECK (good.load() > 100, "audio made real reads");
    CHECK (pool.evictedBlocks() > 0, "churn evicted blocks");
    pool.remove (s);
}

// Serves a fixed interleaved stereo vector (the same data the ClipBuf holds).
struct VecReader : FrameReader
{
    const std::vector<float>& v;
    explicit VecReader (const std::vector<float>& d) : v (d) {}
    int64_t read (int64_t frame, int64_t frames, float* out) noexcept override
    {
        const int64_t total = (int64_t) v.size() / 2, n = std::max<int64_t> (0, std::min (frames, total - frame));
        std::memcpy (out, v.data() + (size_t) frame * 2, (size_t) n * 2 * sizeof (float));
        return n;
    }
};

static std::vector<float> renderVoice (mmsampler::Voice& v, int blocks, int n, BlockPool* pool, std::atomic<uint32_t>& under)
{
    std::vector<float> out;
    std::vector<float> tmp ((size_t) n);
    for (int b = 0; b < blocks && v.isActive(); ++b)
    {
        if (pool) pool->advance();
        std::fill (tmp.begin(), tmp.end(), 0.0f);
        v.render (tmp.data(), n, under);
        out.insert (out.end(), tmp.begin(), tmp.end());
    }
    return out;
}

// A streamed voice whose sample is fully resident renders bit-identical output to the in-RAM ClipBuf voice (pitch shift,
// envelope, release), and a voice that outruns the reader plays silence, counts underruns, then recovers.
static void testVoiceParity()
{
    const int frames = kBlockFrames * 3 + 517;
    std::vector<float> st ((size_t) frames * 2);
    for (int i = 0; i < frames; ++i) { st[(size_t) i * 2] = (float) (0.5 * std::sin (0.031 * i)); st[(size_t) i * 2 + 1] = (float) (0.3 * std::cos (0.017 * i)); }
    mmrt::ClipStore store;
    CHECK (store.load (1, frames).empty(), "clip load");
    CHECK (store.write (1, 0, frames, st.data()).empty(), "clip write");
    CHECK (store.end (1, frames).empty(), "clip end");
    auto buf = store.find (1);

    BlockPool pool ((int64_t) 16 * kBlockBytes);
    std::string e;
    auto s = StreamedSample::create (pool, std::make_unique<VecReader> (st), frames, e);
    CHECK (pool.add (s, frames).empty(), "whole sample as head");

    mmsampler::Params p; p.note = 67; p.rootNote = 60; p.tuneCents = 13; p.attack = 0.002; p.decay = 0.01; p.sustain = 0.6; p.release = 0.01; p.gain = 0.8;
    mmsampler::Voice a, b;
    a.start (buf.get(), p);
    b.start (s.get(), p);
    std::atomic<uint32_t> ua { 0 }, ub { 0 };
    auto ra = renderVoice (a, 20, 128, nullptr, ua);
    auto rb = renderVoice (b, 20, 128, &pool, ub);
    a.noteOff (0); b.noteOff (0);
    auto ta = renderVoice (a, 200, 128, nullptr, ua);
    auto tb = renderVoice (b, 200, 128, &pool, ub);
    CHECK (ra == rb && ta == tb, "streamed voice matches the ClipBuf voice exactly");
    CHECK (! ra.empty() && ua.load() == 0 && ub.load() == 0, "no underruns when resident");
    pool.remove (s);

    // head = 1 block, voice starts deep in the tail before the reader has it: silence + underrun, then it streams in
    auto t = StreamedSample::create (pool, std::make_unique<VecReader> (st), frames, e);
    CHECK (pool.add (t, 1).empty(), "small head");
    mmsampler::Params q; q.startOffset = kBlockFrames * 2 + 10;
    mmsampler::Voice c;
    c.start (t.get(), q);
    std::atomic<uint32_t> uc { 0 };
    std::vector<float> o (64, 0.0f);
    c.render (o.data(), 64, uc);
    CHECK (uc.load() == 1 && t->underrunCount() == 1 && o[0] == 0.0f, "miss reads silence and counts one underrun");
    CHECK (waitResident (*t, kBlockFrames * 2 + 74), "render requested the block");
    pool.advance();
    std::fill (o.begin(), o.end(), 0.0f);
    c.render (o.data(), 64, uc);
    const size_t f = (size_t) (kBlockFrames * 2 + 74);
    CHECK (uc.load() == 1 && o[0] == (st[f * 2] + st[f * 2 + 1]) * 0.5f, "streamed-in block plays the right frame");
    CHECK (t->resident ((int64_t) kBlockFrames * 3), "voice prefetched ahead");
    pool.remove (t);
}

// Async source: asks are queued (as the service queues them for main); the test plays the control thread and answers.
struct AskQueue : BlockSource
{
    std::mutex mu; std::vector<std::pair<int64_t, int64_t>> asks; bool full = false;
    bool request (int64_t frame, int64_t frames) noexcept override
    {
        std::lock_guard<std::mutex> l (mu);
        if (full) return false;
        asks.emplace_back (frame, frames);
        return true;
    }
    std::vector<std::pair<int64_t, int64_t>> take() { std::lock_guard<std::mutex> l (mu); auto a = std::move (asks); asks.clear(); return a; }
    size_t count() { std::lock_guard<std::mutex> l (mu); return asks.size(); }
};

static std::vector<float> ramp (int64_t frame, int64_t frames)
{
    std::vector<float> v ((size_t) frames * 2);
    for (int64_t i = 0; i < frames; ++i) { v[(size_t) i * 2] = (float) (frame + i); v[(size_t) i * 2 + 1] = -(float) (frame + i); }
    return v;
}

static bool waitAsks (AskQueue& q, size_t n, int ms = 2000)
{
    for (int t = 0; t < ms; ++t) { if (q.count() >= n) return true; std::this_thread::sleep_for (std::chrono::milliseconds (1)); }
    return false;
}

static void testAsyncSource()
{
    const int64_t len = kBlockFrames * 8 + 10;
    BlockPool pool ((int64_t) 16 * kBlockBytes);
    std::string e;
    auto* q = new AskQueue();
    auto s = StreamedSample::create (pool, std::unique_ptr<BlockSource> (q), len, e);
    CHECK (s && e.empty(), "async create");
    CHECK (pool.add (s, kBlockFrames) == "sampler sample head missing", "async sample needs its head handed over");
    const auto head = ramp (0, kBlockFrames);
    CHECK (pool.add (s, kBlockFrames + 1, head.data(), kBlockFrames) == "sampler sample head too short", "short head refused");
    CHECK (pool.add (s, kBlockFrames, head.data(), kBlockFrames).empty(), "async add with head");
    int64_t avail = 0;
    const float* p = s->frames (3, avail);
    CHECK (p && p[0] == 3.0f && p[1] == -3.0f, "async head frames");
    // a miss is asked once (not again while outstanding), answered by the control thread, then resident with the right data
    CHECK (s->frames (kBlockFrames * 3 + 5, avail) == nullptr, "async miss");
    CHECK (waitAsks (*q, 1), "miss becomes an ask");
    s->frames (kBlockFrames * 3 + 5, avail);
    std::this_thread::sleep_for (std::chrono::milliseconds (20));
    auto asks = q->take();
    CHECK (asks.size() == 1 && asks[0].first == kBlockFrames * 3 && asks[0].second == kBlockFrames, "one block-aligned ask");
    CHECK (pool.inFlight() == 1, "ask outstanding");
    const auto blk = ramp (kBlockFrames * 3, kBlockFrames);
    CHECK (pool.complete (s.get(), kBlockFrames * 3, kBlockFrames, blk.data()), "answer accepted");
    CHECK (! pool.complete (s.get(), kBlockFrames * 3, kBlockFrames, blk.data()), "duplicate answer ignored");
    pool.advance();
    p = s->frames (kBlockFrames * 3 + 5, avail);
    CHECK (p && p[0] == (float) (kBlockFrames * 3 + 5) && avail == kBlockFrames - 5, "answered block plays");
    // partial last block; a failed answer counts a failure and leaves the block unpublished
    s->prefetch (kBlockFrames * 8, 1);
    CHECK (waitAsks (*q, 1), "last block asked");
    asks = q->take();
    CHECK (asks.size() == 1 && asks[0].second == 10, "last ask is partial");
    const uint32_t f0 = pool.readFailures();
    CHECK (pool.complete (s.get(), kBlockFrames * 8, 10, nullptr), "failure answer matched");
    CHECK (pool.readFailures() == f0 + 1 && ! s->resident (kBlockFrames * 8), "failure counted, not published");
    CHECK (! pool.complete (s.get(), 5, kBlockFrames, blk.data()), "unaligned answer ignored");
    // removing a sample drops its outstanding asks and frees their blocks; a late answer is ignored
    s->prefetch (kBlockFrames * 5, kBlockFrames * 2);
    CHECK (waitAsks (*q, 2), "two more asks");
    CHECK (pool.inFlight() == 2, "two outstanding");
    pool.remove (s);
    CHECK (pool.inFlight() == 0, "remove drops asks");
    const auto late = ramp (kBlockFrames * 5, kBlockFrames);
    CHECK (! pool.complete (s.get(), kBlockFrames * 5, kBlockFrames, late.data()), "late answer after remove ignored");
    CHECK (! s->resident (kBlockFrames * 5), "late answer never published");
    pool.quiesce();
    CHECK (pool.freeBlocks() == 16, "every block back after remove");
}

static void testAsyncCapAndTimeout()
{
    const int64_t len = (int64_t) kBlockFrames * 200;
    BlockPool pool ((int64_t) 150 * kBlockBytes);
    std::string e;
    auto* q = new AskQueue();
    auto s = StreamedSample::create (pool, std::unique_ptr<BlockSource> (q), len, e);
    const auto head = ramp (0, kBlockFrames);
    CHECK (pool.add (s, 1, head.data(), kBlockFrames).empty(), "add");
    s->prefetch (kBlockFrames, (int64_t) kBlockFrames * 120); // nobody answers
    CHECK (waitAsks (*q, (size_t) kMaxInFlight), "asks up to the cap");
    std::this_thread::sleep_for (std::chrono::milliseconds (50));
    CHECK (pool.inFlight() == kMaxInFlight && q->count() == (size_t) kMaxInFlight, "never more outstanding asks than the cap");
    // unanswered asks time out as read failures and free their blocks
    for (int t = 0; t < kInFlightTimeoutMs + 2000 && pool.readFailures() < (uint32_t) kMaxInFlight; ++t) std::this_thread::sleep_for (std::chrono::milliseconds (1));
    CHECK (pool.readFailures() >= (uint32_t) kMaxInFlight, "unanswered asks time out");
    // a full queue refuses: nothing is left outstanding for it
    { std::lock_guard<std::mutex> l (q->mu); q->full = true; q->asks.clear(); }
    pool.remove (s);
    CHECK (pool.inFlight() == 0, "remove clears");
}

// Service glue: declare -> head in the ClipStore -> sampleFor -> asks drained -> answers -> forget.
static void testBroker()
{
    StreamBroker br;
    CHECK (br.setBudget (1) == "stream budget out of range", "tiny budget refused");
    CHECK (br.setBudget (kMinBudgetBytes).empty(), "budget set");
    CHECK (br.declare (7, kBlockFrames * 10, 0) == "stream head out of range", "zero head refused");
    CHECK (br.declare (7, kBlockFrames * 10, kBlockFrames + 1).empty(), "declare");
    CHECK (br.declare (7, kBlockFrames * 10, kBlockFrames) == "clip handle already loaded", "duplicate declare refused");
    CHECK (br.headCapacity (7) == kBlockFrames * 2 && br.isStreamed (7) && ! br.isStreamed (8), "head rounds to blocks");
    mmrt::ClipStore store;
    CHECK (store.load (7, br.headCapacity (7)).empty(), "head clip load");
    std::string e;
    CHECK (! br.sampleFor (7, store.find (7), e) && e == "streamed clip head not loaded", "head pages not ready refused");
    const auto head = ramp (0, kBlockFrames * 2);
    CHECK (store.write (7, 0, kBlockFrames * 2, head.data()).empty() && store.end (7, kBlockFrames * 2).empty(), "head written");
    CHECK (br.poolPtr() == nullptr, "no pool before first use");
    auto s = br.sampleFor (7, store.find (7), e);
    CHECK (s && e.empty() && br.poolPtr() != nullptr, "sample registered, pool created");
    CHECK (br.sampleFor (7, store.find (7), e) == s, "one sample per handle");
    CHECK (br.setBudget (kMinBudgetBytes * 2) == "stream budget is fixed once streaming started", "budget fixed after start");
    int64_t avail = 0;
    const float* p = s->frames (kBlockFrames + 3, avail);
    CHECK (p && p[0] == (float) (kBlockFrames + 3), "head plays from the ClipStore copy");
    CHECK (s->frames (kBlockFrames * 4, avail) == nullptr, "tail miss");
    std::vector<StreamBroker::Ask> asks;
    for (int t = 0; t < 2000 && asks.empty(); ++t) { br.drainAsks (asks); if (asks.empty()) std::this_thread::sleep_for (std::chrono::milliseconds (1)); }
    CHECK (asks.size() == 1 && asks[0].handle == 7 && asks[0].frame == kBlockFrames * 4 && asks[0].frames == kBlockFrames, "ask drained for main");
    CHECK (br.busy(), "ask outstanding");
    const auto blk = ramp (kBlockFrames * 4, kBlockFrames);
    CHECK (br.answer (7, kBlockFrames * 4, kBlockFrames, blk.data()).empty(), "answer");
    br.poolPtr()->advance();
    p = s->frames (kBlockFrames * 4 + 1, avail);
    CHECK (p && p[0] == (float) (kBlockFrames * 4 + 1) && ! br.busy(), "answered block plays");
    const auto st = br.stats();
    CHECK (st.samples == 1 && st.loaded >= 1 && st.budgetBytes == kMinBudgetBytes, "stats");
    CHECK (br.answer (9, 0, kBlockFrames, blk.data()) == "unknown streamed clip", "answer for an unknown handle refused");
    br.forget (7);
    CHECK (! br.isStreamed (7) && br.stats().samples == 0, "forget");
    CHECK (s->frames (kBlockFrames * 4 + 1, avail) == nullptr, "forgotten sample plays misses, memory still valid (pinned)");
    CHECK (br.answer (7, kBlockFrames * 5, kBlockFrames, blk.data()) == "unknown streamed clip", "late answer after forget refused");
    CHECK (StreamBroker().sampleFor (3, nullptr, e) == nullptr && e == "clip is not streamed", "undeclared handle");
    CHECK (StreamBroker().setBudget (kMaxBudgetBytes + 1) == "stream budget out of range", "budget above 4 GiB refused");

    // Not enough memory for the budget: an error reply, no pool, the service keeps running; a later try may succeed.
    StreamBroker low;
    CHECK (low.setBudget (kMinBudgetBytes).empty() && low.declare (5, kBlockFrames * 4, kBlockFrames).empty(), "low-memory declare");
    mmrt::ClipStore store2;
    const auto head2 = ramp (0, kBlockFrames);
    CHECK (store2.load (5, low.headCapacity (5)).empty() && store2.write (5, 0, kBlockFrames, head2.data()).empty() && store2.end (5, kBlockFrames).empty(), "low-memory head");
    low.makePool = [] (int64_t) -> std::unique_ptr<BlockPool> { throw std::bad_alloc(); };
    CHECK (! low.sampleFor (5, store2.find (5), e) && e == "not enough memory for the stream budget" && low.poolPtr() == nullptr, "bad_alloc becomes an error reply");
    low.makePool = [] (int64_t b) { return std::make_unique<BlockPool> (b); };
    CHECK (low.sampleFor (5, store2.find (5), e) && e.empty() && low.poolPtr() != nullptr, "retry after memory frees up");
    low.forget (5);
}

int main()
{
    testHeadAndStream();
    testBudgetAndEviction();
    testFailureAndLifetime();
    testConcurrentIntegrity();
    testVoiceParity();
    testAsyncSource();
    testAsyncCapAndTimeout();
    testBroker();
    std::printf (gFailed == 0 ? "sample stream: all passed\n" : "sample stream: %d FAILED\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}
