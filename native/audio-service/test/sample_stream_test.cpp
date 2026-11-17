// Tests for src/SampleStream.h (preload head, background block reader, RAM budget, eviction). Plain C++17.
//   mm-sample-stream-test.exe   exit code 0 = all passed
#include "../src/SampleStream.h"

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
    CHECK (StreamedSample::create (pool, nullptr, 10, e) == nullptr && ! e.empty(), "null reader refused");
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

int main()
{
    testHeadAndStream();
    testBudgetAndEviction();
    testFailureAndLifetime();
    testConcurrentIntegrity();
    std::printf (gFailed == 0 ? "sample stream: all passed\n" : "sample stream: %d FAILED\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}
