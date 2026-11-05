// Headless tests for the recording core (src/RecEngine.h, DAW-C2). No JUCE, no device: a simulated input source.
//   mm-rec-test.exe   runs every test, exit code 0 = all passed
// Input channel k at absolute frame f carries the exact float (f + k * 4000000), so a missing, repeated or shifted sample is
// visible as a mismatch. The audio side is driven by this program (the "device callback"); the writer is a real thread
// that stalls at random like a busy UI would.
#include "../src/RecEngine.h"

#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <new>
#include <random>
#include <thread>

static thread_local bool gRtGuard = false;
static std::atomic<long> gAllocs { 0 };

void* operator new (std::size_t n)
{
    if (gRtGuard) gAllocs.fetch_add (1);
    if (void* p = std::malloc (n ? n : 1)) return p;
    throw std::bad_alloc();
}
void operator delete (void* p) noexcept { std::free (p); }
void operator delete (void* p, std::size_t) noexcept { std::free (p); }

static int gFailed = 0;
#define CHECK(cond, msg) do { if (! (cond)) { std::printf ("  FAIL: %s (%s:%d)\n", msg, __FILE__, __LINE__); ++gFailed; } } while (0)

using namespace mmrec;

static float sampleAt (int64_t f, int k) { return (float) (f + (int64_t) k * 4000000); }

// Fills nIn input channels for frames [f0, f0+n).
struct Source
{
    int nIn;
    std::vector<std::vector<float>> bufs;
    std::vector<const float*> ptrs;
    explicit Source (int channels, int maxBlock) : nIn (channels), bufs ((size_t) channels, std::vector<float> ((size_t) maxBlock)), ptrs ((size_t) channels) {}
    const float* const* fill (int64_t f0, int n)
    {
        for (int k = 0; k < nIn; ++k)
        {
            for (int i = 0; i < n; ++i) bufs[(size_t) k][(size_t) i] = sampleAt (f0 + i, k);
            ptrs[(size_t) k] = bufs[(size_t) k].data();
        }
        return ptrs.data();
    }
};

static RecEngine::TrackConfig cfg (std::initializer_list<int> inputs)
{
    RecEngine::TrackConfig c;
    c.channelCount = (int) inputs.size();
    int i = 0;
    for (int v : inputs) c.inputs[i++] = v;
    return c;
}

struct Capture
{
    std::vector<float> data;
    int channels = 0;
    void operator() (const float* p, size_t frames, int nc) { channels = nc; data.insert (data.end(), p, p + frames * (size_t) nc); }
};

static void testGainClamp()
{
    std::printf ("gain clamp\n");
    CHECK (clampInputGain (1.0f) == 1.0f, "unity stays");
    CHECK (clampInputGain (-3.0f) == 0.0f, "negative clamps to 0");
    CHECK (clampInputGain (100.0f) == kMaxInputGain, "large clamps to +12 dB");
    CHECK (clampInputGain (NAN) == 1.0f, "NaN is unity");
    CHECK (clampInputGain (INFINITY) == 1.0f, "infinity is unity");
    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0 }) }, 2).empty(), "configure");
    e.setGain (0, 9.0f);
    CHECK (e.gain (0) == kMaxInputGain, "engine clamps");
}

static void testConfigureRules()
{
    std::printf ("configure rules\n");
    RecEngine e;
    CHECK (! e.configure ({ cfg ({ 5 }) }, 2).empty(), "input past the device is refused");
    CHECK (! e.configure ({ RecEngine::TrackConfig {} }, 2).empty(), "zero channels is refused");
    CHECK (e.configure ({ cfg ({ 0, 1 }), cfg ({ 0 }) }, 2).empty(), "two tracks may share an input");
    e.setArmed (0, true);
    e.start();
    CHECK (! e.configure ({ cfg ({ 0 }) }, 2).empty(), "no reconfigure while recording");
    e.stop();
}

// Two inputs recorded at once (a stereo track on 0/1 and a mono track on 2), 60 s at 48 kHz, 480-frame blocks (other sizes
// below), the writer thread stalling like a busy UI, the audio side paced at 10x real time.
static void testTwoInputs60s (int block)
{
    std::printf ("two inputs for 60 s, block %d, busy writer\n", block);
    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0, 1 }), cfg ({ 2 }) }, 3).empty(), "configure");
    e.setArmed (0, true);
    e.setArmed (1, true);
    CHECK (e.start() == 2, "two armed tracks start");

    const int64_t total = (int64_t) 48000 * 60;
    std::atomic<bool> done { false };
    Capture cap0, cap1;
    std::thread writer ([&] {
        std::mt19937 rng (7);
        for (;;)
        {
            const bool last = done.load();
            e.drain (0, cap0);
            e.drain (1, cap1);
            if (last) break;
            const int r = (int) (rng() % 100);
            // a stall of up to 60 ms wall = 600 ms of audio at the 10x pacing, now and then (an import, a window drag)
            std::this_thread::sleep_for (std::chrono::milliseconds (r < 5 ? 40 + (int) (rng() % 20) : (r < 40 ? 1 : 0)));
        }
    });

    Source src (3, 4096);
    long allocs = 0;
    const auto t0 = std::chrono::steady_clock::now();
    int64_t f = 0;
    while (f < total)
    {
        const int n = (int) std::min<int64_t> (block, total - f);
        const auto* in = src.fill (f, n);
        gRtGuard = true;
        const long before = gAllocs.load();
        e.process (in, 3, n);
        allocs += gAllocs.load() - before;
        gRtGuard = false;
        f += n;
        // pace: 10x real time (busy wait, the audio thread never sleeps in a real callback either)
        const auto due = t0 + std::chrono::nanoseconds ((long long) ((double) f / 48000.0 * 1e9 / 10.0));
        while (std::chrono::steady_clock::now() < due) std::this_thread::yield();
    }
    e.stop();
    done = true;
    writer.join();

    CHECK (allocs == 0, "process() allocates nothing");
    const TrackStatus s0 = e.status (0), s1 = e.status (1);
    CHECK (s0.recordedFrames == (uint64_t) total && s1.recordedFrames == (uint64_t) total, "recorded frame count equals the length");
    CHECK (s0.lostFrames == 0 && s1.lostFrames == 0, "no lost frames");
    CHECK (cap0.data.size() == (size_t) total * 2 && cap1.data.size() == (size_t) total, "sample counts equal the expected length");
    bool ok = true;
    for (int64_t i = 0; i < total && ok; ++i)
    {
        ok = cap0.data[(size_t) i * 2] == sampleAt (i, 0) && cap0.data[(size_t) i * 2 + 1] == sampleAt (i, 1) && cap1.data[(size_t) i] == sampleAt (i, 2);
    }
    CHECK (ok, "every sample of both tracks is exactly the input (none missing, repeated or shifted)");
}

static void testOverflowIsCountedNotSilent()
{
    std::printf ("ring overflow is counted\n");
    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
    e.setArmed (0, true);
    e.start();
    Source src (1, 4096);
    const int64_t total = (int64_t) kRingFrames + 100000; // the writer never runs
    for (int64_t f = 0; f < total; f += 4096)
        e.process (src.fill (f, (int) std::min<int64_t> (4096, total - f)), 1, (int) std::min<int64_t> (4096, total - f));
    e.stop();
    const TrackStatus s = e.status (0);
    CHECK (s.recordedFrames + s.lostFrames == (uint64_t) total, "recorded + lost accounts for every frame");
    CHECK (s.lostFrames > 0, "frames that did not fit are reported lost");
    Capture cap;
    e.drain (0, cap);
    CHECK (cap.data.size() == s.recordedFrames, "what was kept can be drained");
    bool ok = true;
    for (size_t i = 0; i < cap.data.size() && ok; ++i) ok = cap.data[i] == sampleAt ((int64_t) i, 0);
    CHECK (ok, "the kept audio is intact (a gap at the end, never corruption)");
}

static void testDeviceLossKeepsAudio()
{
    std::printf ("device lost mid-record keeps what was written\n");
    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
    e.setArmed (0, true);
    e.start();
    Source src (1, 480);
    Capture cap;
    for (int64_t f = 0; f < 48000; f += 480) e.process (src.fill (f, 480), 1, 480);
    e.drain (0, cap);
    for (int b = 0; b < 10; ++b) e.process (nullptr, 0, 480); // input vanished: silence, no crash
    e.stop();
    e.drain (0, cap);
    CHECK (cap.data.size() == 48000 + 4800, "the take keeps its length through the loss");
    bool ok = true;
    for (size_t i = 0; i < 48000 && ok; ++i) ok = cap.data[i] == sampleAt ((int64_t) i, 0);
    CHECK (ok, "audio written before the loss is intact");
    CHECK (cap.data[48000] == 0.0f && cap.data.back() == 0.0f, "lost input is silence, not garbage");
}

static void testClipAndPeak()
{
    std::printf ("clip latch and peak\n");
    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
    e.setArmed (0, true);
    e.setGain (0, 2.0f);
    std::vector<float> x (100, 0.25f);
    const float* in[1] = { x.data() };
    e.process (in, 1, 100); // armed but not recording: metered only
    TrackStatus s = e.status (0);
    CHECK (std::fabs (s.peak - 0.5f) < 1e-6f, "peak includes the gain");
    CHECK (! s.clipped, "no clip yet");
    CHECK (e.status (0).peak == 0.0f, "peak is read-and-reset (the UI keeps the hold)");
    x[10] = 0.6f; // 1.2 after gain
    e.process (in, 1, 100);
    s = e.status (0);
    CHECK (s.clipped && s.clippedSamples == 1, "an over-full-scale sample is latched, not hidden");
    e.process (in, 1, 100);
    CHECK (e.status (0).clipped, "the latch stays until reset");
    e.resetClip (0);
    CHECK (! e.status (0).clipped, "reset clears the latch");
    Capture cap;
    e.start();
    e.process (in, 1, 100);
    e.stop();
    e.drain (0, cap);
    CHECK (cap.data[10] == 1.2f, "the recording keeps the value above 1.0 (float, nothing clipped silently)");
}

static void testArmOnlyRecords()
{
    std::printf ("only armed tracks record; monitor mixes\n");
    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0 }), cfg ({ 1 }) }, 2).empty(), "configure");
    e.setArmed (1, true);
    CHECK (e.start() == 1, "one armed");
    Source src (2, 64);
    e.process (src.fill (0, 64), 2, 64);
    e.stop();
    CHECK (e.status (0).recordedFrames == 0 && e.status (1).recordedFrames == 64, "unarmed track records nothing");

    RecEngine m;
    CHECK (m.configure ({ cfg ({ 0 }) }, 1).empty(), "configure monitor");
    m.setArmed (0, true);
    std::vector<float> in (8, 0.5f), l (8, 0.0f), r (8, 0.0f);
    const float* ip[1] = { in.data() };
    m.mixMonitor (ip, 1, l.data(), r.data(), 8);
    CHECK (l[0] == 0.0f && r[0] == 0.0f, "monitor off: silent");
    m.setMonitor (0, MonitorMode::Software);
    m.mixMonitor (ip, 1, l.data(), r.data(), 8);
    CHECK (l[0] == 0.5f && r[0] == 0.5f, "software monitor: mono is centred, no attenuation");
    m.setArmed (0, false);
    std::fill (l.begin(), l.end(), 0.0f);
    m.mixMonitor (ip, 1, l.data(), r.data(), 8);
    CHECK (l[0] == 0.0f, "a disarmed track is not monitored");
}

int main()
{
    testGainClamp();
    testConfigureRules();
    testClipAndPeak();
    testArmOnlyRecords();
    testOverflowIsCountedNotSilent();
    testDeviceLossKeepsAudio();
    testTwoInputs60s (480);
    testTwoInputs60s (64);
    testTwoInputs60s (4096);
    if (gFailed != 0) { std::printf ("%d check(s) failed\n", gFailed); return 1; }
    std::printf ("all rec tests passed\n");
    return 0;
}
