// Headless tests for the recording core (src/RecEngine.h, DAW-C2). No JUCE, no device: a simulated input source.
//   mm-rec-test.exe   runs every test, exit code 0 = all passed
// Input channel k at absolute frame f carries the exact float (f + k * 4000000), so a missing, repeated or shifted sample is
// visible as a mismatch. The audio side is driven by this program (the "device callback"); the writer is a real thread
// that stalls at random like a busy UI would.
#include "../src/RecEngine.h"
#include "../src/RtEngine.h" // R12b-resampling-b record taps

#include <chrono>
#include <cstring>
#include <string>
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

struct RtGuard
{
    RtGuard() { gRtGuard = true; }
    ~RtGuard() { gRtGuard = false; }
};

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

// ---- DAW-C3: sample-exact punch, loop takes, pre-roll ------------------------------------------------------------------
// Input sample at timeline position p carries sampleAt(p, 0) (the loop re-plays the same positions, as a looping transport does).
struct TakeCapture
{
    std::vector<std::vector<float>> takes;
    void operator() (const float* p, size_t frames, int, int take)
    {
        if ((int) takes.size() <= take) takes.resize ((size_t) take + 1);
        takes[(size_t) take].insert (takes[(size_t) take].end(), p, p + frames);
    }
};

// Runs `total` frames through the engine in blocks of `block`; the input at the k-th frame processed is timeline origin+k, wrapped by the loop.
static void runWindow (RecEngine& e, const RecEngine::Window& w, int64_t total, int block, TakeCapture& cap)
{
    CHECK (e.setWindow (w).empty(), "window accepted");
    e.setArmed (0, true);
    CHECK (e.start() == 1, "armed");
    int64_t pos = w.origin;
    const bool loopOn = w.loopEnd > w.loopStart;
    std::vector<float> buf ((size_t) block);
    for (int64_t done = 0; done < total;)
    {
        const int n = (int) std::min<int64_t> (block, total - done);
        for (int i = 0; i < n; ++i)
        {
            buf[(size_t) i] = sampleAt (pos, 0);
            ++pos;
            if (loopOn && pos >= w.loopEnd) pos = w.loopStart;
        }
        const float* ptr = buf.data();
        e.process (&ptr, 1, n);
        done += n;
        e.drainTakes (0, cap);
    }
    e.stop();
    e.drainTakes (0, cap);
}

static void testPunchExact (int block)
{
    std::printf ("punch in/out exact, block %d\n", block);
    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
    RecEngine::Window w;
    w.origin = 1000;
    w.punchIn = 1000 + 1234;   // not a multiple of any block size
    w.punchOut = 1000 + 9001;
    TakeCapture cap;
    runWindow (e, w, 20000, block, cap);
    CHECK (cap.takes.size() == 1, "one take");
    bool ok = cap.takes.size() == 1 && cap.takes[0].size() == (size_t) (w.punchOut - w.punchIn);
    CHECK (ok, "kept exactly punchOut - punchIn frames");
    for (size_t i = 0; ok && i < cap.takes[0].size(); ++i)
        if (cap.takes[0][i] != sampleAt (w.punchIn + (int64_t) i, 0)) { ok = false; break; }
    CHECK (ok, "first kept sample is the punch-in sample and the last is the one before punch-out");
    CHECK (e.takeInfo (0, 0).timelinePos == w.punchIn, "take starts at the punch-in position");
    CHECK (e.status (0).recordedFrames == (uint64_t) (w.punchOut - w.punchIn), "recorded count matches");
}

static void testPunchOnBlockEdges()
{
    std::printf("punch on block edges\n");
    for (int block : { 64, 256 })
    {
        RecEngine e;
        CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
        RecEngine::Window w;
        w.punchIn = 256; w.punchOut = 512; // exact block multiples
        TakeCapture cap;
        runWindow (e, w, 1024, block, cap);
        bool ok = cap.takes.size() == 1 && cap.takes[0].size() == 256 && cap.takes[0].front() == sampleAt (256, 0) && cap.takes[0].back() == sampleAt (511, 0);
        CHECK (ok, "boundary on a block edge keeps first and last sample");
        // punch of a single sample
        RecEngine e1;
        CHECK (e1.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
        w.punchIn = 300; w.punchOut = 301;
        TakeCapture c1;
        runWindow (e1, w, 1024, block, c1);
        CHECK (c1.takes.size() == 1 && c1.takes[0].size() == 1 && c1.takes[0][0] == sampleAt (300, 0), "a one-sample punch keeps exactly that sample");
    }
}

static void testPreRollNegativeOrigin()
{
    std::printf ("pre-roll / count-in before zero\n");
    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
    RecEngine::Window w;
    w.origin = -500;   // count-in: the clock runs before timeline zero, nothing is kept until the punch-in
    w.punchIn = 0;
    w.punchOut = 700;
    TakeCapture cap;
    runWindow (e, w, 2000, 480, cap);
    bool ok = cap.takes.size() == 1 && cap.takes[0].size() == 700;
    CHECK (ok, "count-in is not recorded; the take is exactly the punch range");
    CHECK (ok && cap.takes[0][0] == sampleAt (0, 0) && e.takeInfo (0, 0).timelinePos == 0, "take starts at timeline 0");
}

static void testLoopTakes (int block)
{
    std::printf ("loop recording takes, block %d\n", block);
    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
    RecEngine::Window w;
    w.origin = 1000;
    w.loopStart = 1000; w.loopEnd = 1000 + 3001;   // odd length, not a block multiple
    TakeCapture cap;
    runWindow (e, w, 3001 * 4 + 1500, block, cap);   // 4 full cycles and half of a fifth
    CHECK (e.takeCount (0) == 5, "N cycles produce N takes");
    bool ok = cap.takes.size() == 5;
    for (size_t k = 0; ok && k < 5; ++k)
    {
        const size_t expect = k < 4 ? 3001 : 1500;
        ok = cap.takes[k].size() == expect && e.takeInfo (0, (int) k).frames == expect && e.takeInfo (0, (int) k).timelinePos == 1000;
        for (size_t i = 0; ok && i < expect; ++i)
            if (cap.takes[k][i] != sampleAt (1000 + (int64_t) i, 0)) ok = false;
    }
    CHECK (ok, "every take holds the loop region, sample for sample, starting on the loop start");
    CHECK (e.status (0).recordedFrames == (uint64_t) (3001 * 4 + 1500), "no frame lost or duplicated across the wraps");
}

static void testLoopWithPunch()
{
    std::printf ("loop with punch inside\n");
    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
    RecEngine::Window w;
    w.origin = 0; w.loopStart = 0; w.loopEnd = 1000;
    w.punchIn = 200; w.punchOut = 700;
    TakeCapture cap;
    runWindow (e, w, 3000, 480, cap);
    bool ok = cap.takes.size() == 3;
    for (size_t k = 0; ok && k < 3; ++k)
        ok = cap.takes[k].size() == 500 && cap.takes[k].front() == sampleAt (200, 0) && cap.takes[k].back() == sampleAt (699, 0);
    CHECK (ok, "each cycle keeps exactly the punch range");
}

static void testWindowRules()
{
    std::printf ("window rules\n");
    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
    RecEngine::Window w;
    w.punchIn = 100; w.punchOut = 100;
    CHECK (! e.setWindow (w).empty(), "empty punch is refused");
    w = {}; w.loopStart = 100; w.loopEnd = 120;
    CHECK (! e.setWindow (w).empty(), "a tiny loop is refused");
    w = {}; w.loopStart = 0; w.loopEnd = 1000; w.origin = 1000;
    CHECK (! e.setWindow (w).empty(), "start at or after the loop end is refused");
    w = {}; w.loopStart = -10; w.loopEnd = 1000;
    CHECK (! e.setWindow (w).empty(), "negative loop start is refused");
    e.setArmed (0, true);
    e.start();
    CHECK (! e.setWindow (RecEngine::Window {}).empty(), "no change while recording");
    e.stop();
}

// ---- R12b-resampling-b: record taps (a track's post-fader output, a bus, the master) through the real-time engine ----------

static mmrt::Clip sineClip (int64_t start, int64_t len, float f, float a) { mmrt::Clip c; c.start = start; c.length = len; c.source = mmrt::Source::Sine; c.freq = f; c.amp = a; return c; }
static mmrt::TrackSpec trackSpec (const char* id, float g, float p, std::vector<mmrt::Clip> clips, const char* outTo = "")
{
    mmrt::TrackSpec t; t.id = id; t.gain = g; t.pan = p; t.clips = std::move (clips); t.outTo = outTo; return t;
}
// Two tracks: "a" a tone panned left, "b" another tone (the recorder's own track in the master print).
static mmrt::GraphSpec tapGraph (bool withB = true, bool bMuted = false)
{
    mmrt::GraphSpec g;
    g.master = 0.9f;
    g.tracks.push_back (trackSpec ("a", 0.8f, -0.5f, { sineClip (0, 30000, 440.0f, 0.5f) }));
    if (withB) { g.tracks.push_back (trackSpec ("b", 1.0f, 0.3f, { sineClip (100, 30000, 660.0f, 0.4f) })); g.tracks.back().mute = bMuted; }
    return g;
}

struct StereoTake { std::vector<float> l, r; };
struct Played { StereoTake rec, mix; };

// The device callback of the service in miniature: render a chunk, then hand the recorder the tap pointers of that chunk
// (track slots from the engine, the master = the chunk's mix). Recorder track 0 is drained into `rec`.
static Played playAndRecord (mmrt::Engine& e, RecEngine& r, int frames, int block)
{
    Played out;
    std::vector<float> L ((size_t) block), R ((size_t) block);
    const float* taps[kTapChannels] = {};
    for (int f = 0; f < frames; f += block)
    {
        const int n = std::min (block, frames - f);
        {
            RtGuard g;
            e.render (L.data(), R.data(), n);
            for (int s = 0; s < mmrt::kMaxTracks; ++s) { taps[2 * s] = e.recTapL (s); taps[2 * s + 1] = e.recTapR (s); }
            taps[2 * kTapMaster] = L.data();
            taps[2 * kTapMaster + 1] = R.data();
            r.process (nullptr, 0, n, taps);
        }
        out.mix.l.insert (out.mix.l.end(), L.begin(), L.begin() + n);
        out.mix.r.insert (out.mix.r.end(), R.begin(), R.begin() + n);
    }
    r.stop();
    r.drain (0, [&] (const float* p, size_t fr, int nc) {
        for (size_t i = 0; i < fr; ++i) { out.rec.l.push_back (p[i * (size_t) nc]); out.rec.r.push_back (p[i * (size_t) nc + 1]); }
    });
    return out;
}

static StereoTake bounce (const mmrt::GraphSpec& g, int frames, int block)
{
    mmrt::Engine e; e.setSampleRate (48000.0);
    mmrt::Controller c (e);
    CHECK (c.setGraph (g).empty(), "reference graph");
    CHECK (c.play (0).empty(), "reference play");
    StereoTake t;
    std::vector<float> L ((size_t) block), R ((size_t) block);
    for (int f = 0; f < frames; f += block)
    {
        const int n = std::min (block, frames - f);
        e.render (L.data(), R.data(), n);
        t.l.insert (t.l.end(), L.begin(), L.begin() + n);
        t.r.insert (t.r.end(), R.begin(), R.begin() + n);
    }
    return t;
}

static bool sameTake (const StereoTake& a, const StereoTake& b)
{
    return a.l.size() == b.l.size() && a.r.size() == b.r.size() && ! a.l.empty()
        && std::memcmp (a.l.data(), b.l.data(), a.l.size() * 4) == 0 && std::memcmp (a.r.data(), b.r.data(), a.r.size() * 4) == 0;
}
static float peakOf (const StereoTake& t) { float p = 0; for (float v : t.l) p = std::max (p, std::fabs (v)); for (float v : t.r) p = std::max (p, std::fabs (v)); return p; }

static void testTrackTapExact (int block)
{
    std::printf ("record tap: track A onto track B is A's post-fader output, block %d\n", block);
    const int frames = 24000;
    mmrt::Engine e; e.setSampleRate (48000.0);
    mmrt::Controller c (e);
    CHECK (c.setGraph (tapGraph()).empty(), "graph");
    CHECK (c.setRecordTaps ({ "a" }, {}).empty(), "tap a");
    RecEngine r;
    CHECK (r.configure ({ RecEngine::TrackConfig::fromTap (c.nodeOf ("a")) }, 0).empty(), "configure a tap track with no device inputs");
    r.setArmed (0, true);
    CHECK (r.start() == 1, "start");
    CHECK (c.play (0).empty(), "play");
    gAllocs = 0;
    const Played p = playAndRecord (e, r, frames, block);
    CHECK (gAllocs.load() == 0, "no allocation in render + tap + record");
    // A alone through a master at unity is exactly A's contribution (one float rounding of the same double sum).
    mmrt::GraphSpec ref = tapGraph (false);
    ref.master = 1.0f;
    const StereoTake want = bounce (ref, frames, block);
    CHECK (sameTake (p.rec, want), "recorded tap equals A's post-fader output sample-exact");
    CHECK (peakOf (p.rec) > 0.1f, "the tap is audible");
    CHECK (c.recordTapLatency ("a") == 0 && c.recordTapLatency ("@master") == 0, "no plugin latency: tap latency 0");
    CHECK (c.recordTapLatency ("nope") == -1, "unknown id");
}

static void testBusTap()
{
    std::printf ("record tap: a bus return and a track feeding it\n");
    const int frames = 12000, block = 256;
    mmrt::GraphSpec g;
    g.master = 1.0f;
    g.tracks.push_back (trackSpec ("a", 0.8f, -0.5f, { sineClip (0, 30000, 440.0f, 0.5f) }, "bus"));
    g.tracks.push_back (trackSpec ("bus", 0.7f, 0.2f, {}));
    mmrt::Engine e; e.setSampleRate (48000.0);
    mmrt::Controller c (e);
    CHECK (c.setGraph (g).empty(), "graph");
    CHECK (c.setRecordTaps ({ "bus" }, {}).empty(), "tap the bus");
    RecEngine r;
    CHECK (r.configure ({ RecEngine::TrackConfig::fromTap (c.nodeOf ("bus")) }, 0).empty(), "configure");
    r.setArmed (0, true);
    r.start();
    CHECK (c.play (0).empty(), "play");
    const Played p = playAndRecord (e, r, frames, block);
    CHECK (sameTake (p.rec, p.mix), "the only master-bound bus at master unity equals the master mix");
    CHECK (peakOf (p.rec) > 0.05f, "the bus tap is audible");
}

static void testMasterPrintSilencesTarget (int block)
{
    std::printf ("record tap: master print onto B equals a bounce with B silent, block %d\n", block);
    const int frames = 24000;
    mmrt::Engine e; e.setSampleRate (48000.0);
    mmrt::Controller c (e);
    CHECK (c.setGraph (tapGraph()).empty(), "graph");
    CHECK (c.setRecordTaps ({}, { "b" }).empty(), "silence the recorder's own track");
    RecEngine r;
    CHECK (r.configure ({ RecEngine::TrackConfig::fromTap (kTapMaster) }, 0).empty(), "configure a master print");
    r.setArmed (0, true);
    r.start();
    CHECK (c.play (0).empty(), "play");
    const Played p = playAndRecord (e, r, frames, block);
    const StereoTake want = bounce (tapGraph (true, true), frames, block);
    CHECK (sameTake (p.rec, want), "master print equals an offline bounce with the target muted");
    CHECK (sameTake (p.rec, p.mix), "and equals what played");
    CHECK (! sameTake (p.rec, bounce (tapGraph(), frames, block)), "the target is really left out");
    // Cleared: the target plays again (the flags never outlive the take).
    CHECK (c.setRecordTaps ({}, {}).empty(), "clear");
    CHECK (! e.slot (c.nodeOf ("b")).recSilence.load(), "silence cleared");
}

static void testTapRules()
{
    std::printf ("record tap: configure and controller rules\n");
    RecEngine r;
    CHECK (r.configure ({ RecEngine::TrackConfig::fromTap (kTapMaster) }, 0).empty(), "master tap needs no device input");
    auto bad = RecEngine::TrackConfig::fromTap (3); bad.channelCount = 1;
    CHECK (! r.configure ({ bad }, 0).empty(), "a mono tap is refused");
    CHECK (! r.configure ({ RecEngine::TrackConfig::fromTap (kMaxTaps) }, 0).empty(), "tap past the master is refused");
    auto odd = RecEngine::TrackConfig::fromTap (2); odd.inputs[0] = 7;
    CHECK (! r.configure ({ odd }, 0).empty(), "tap channels must be the tap's pair");
    auto neg = cfg ({ 0 }); neg.tap = -2;
    CHECK (! r.configure ({ neg }, 2).empty(), "unknown source kind is refused");
    CHECK (r.configure ({ RecEngine::TrackConfig::fromTap (0), cfg ({ 0 }) }, 1).empty(), "a tap and an input track together");
    CHECK (r.tapOf (0) == 0 && r.tapOf (1) == -1, "tapOf");

    mmrt::Engine e; e.setSampleRate (48000.0);
    mmrt::Controller c (e);
    CHECK (c.setGraph (tapGraph()).empty(), "graph");
    CHECK (! c.setRecordTaps ({ "nope" }, {}).empty(), "unknown source refused");
    CHECK (! c.setRecordTaps ({ "a" }, { "a" }).empty(), "a tapped track cannot be silenced");
    CHECK (c.setRecordTaps ({ "a" }, { "gone" }).empty(), "a silenced id not in the graph plays nothing: accepted");
    CHECK (! c.recordTapLost(), "nothing lost");
}

static void testSlotReuseDropsTap()
{
    std::printf ("record tap: a source removed from the graph is never replaced by another track\n");
    mmrt::Engine e; e.setSampleRate (48000.0);
    mmrt::Controller c (e);
    CHECK (c.setGraph (tapGraph()).empty(), "graph");
    const int sa = c.nodeOf ("a");
    CHECK (c.setRecordTaps ({ "a" }, { "b" }).empty(), "tap a, silence b");
    mmrt::GraphSpec g2;
    g2.tracks.push_back (trackSpec ("b", 1.0f, 0.3f, { sineClip (100, 30000, 660.0f, 0.4f) }));
    for (int i = 0; i < mmrt::kMaxTracks - 1; ++i) // fill every slot so a new tenant must reuse a's slot
    {
        const std::string id = "x" + std::to_string (i);
        g2.tracks.push_back (trackSpec ("", 1.0f, 0.0f, { sineClip (0, 30000, 330.0f, 0.2f) }));
        g2.tracks.back().id = id;
    }
    CHECK (c.setGraph (g2).empty(), "graph without a (slots full)");
    CHECK (c.recordTapLost(), "the take is told a source left");
    CHECK (! e.slot (sa).recTap.load(), "a's old slot is no longer tapped");
    CHECK (e.slot (c.nodeOf ("b")).recSilence.load(), "b is still silenced");
    std::vector<float> L (256), R (256);
    e.render (L.data(), R.data(), 256);
    CHECK (e.recTapL (sa) == nullptr, "no tap pointer for the reused slot");
}

// With plugin latency on b, a master-bound tap of a is aligned with the master: the recorded tap equals the master mix of a
// alone with the same compensation, and its reported lateness is the PDC total.
static void testTapFollowsPdc()
{
    std::printf ("record tap: placement latency follows plugin delay compensation\n");
    const int frames = 12000, block = 512;
    mmrt::Engine e; e.setSampleRate (48000.0);
    mmrt::Controller c (e);
    c.setPluginLatency ("b", 300);
    mmrt::GraphSpec g = tapGraph();
    CHECK (c.setGraph (g).empty(), "graph with 300 samples of plugin latency on b");
    CHECK (c.pdcTotal() == 300, "PDC total 300");
    CHECK (c.recordTapLatency ("a") == 300, "a master-bound track is tapped aligned with the master");
    CHECK (c.recordTapLatency ("@master") == c.outputLatency(), "the master print is late by the whole output latency");
    CHECK (c.setRecordTaps ({ "a" }, {}).empty(), "tap a");
    RecEngine r;
    CHECK (r.configure ({ RecEngine::TrackConfig::fromTap (c.nodeOf ("a")) }, 0).empty(), "configure");
    r.setArmed (0, true);
    r.start();
    CHECK (c.play (0).empty(), "play");
    const Played p = playAndRecord (e, r, frames, block);
    // The tone of a starts at frame 0 of the timeline: in the tap it starts exactly 300 samples late.
    int first = -1;
    for (size_t i = 0; i < p.rec.l.size(); ++i) if (p.rec.l[i] != 0.0f) { first = (int) i; break; }
    CHECK (first >= 300 && first <= 301, "tap content is late by the reported latency");
    // A routed track (into a bus) reports its own PDC position instead.
    mmrt::GraphSpec r2;
    r2.tracks.push_back (trackSpec ("a", 0.8f, -0.5f, { sineClip (0, 30000, 440.0f, 0.5f) }, "bus"));
    r2.tracks.push_back (trackSpec ("b", 1.0f, 0.3f, { sineClip (100, 30000, 660.0f, 0.4f) }));
    r2.tracks.push_back (trackSpec ("bus", 1.0f, 0.0f, {}));
    CHECK (c.setGraph (r2).empty(), "routed graph");
    CHECK (c.recordTapLatency ("a") == 0, "a routed track without latency of its own is not late");
    CHECK (c.recordTapLatency ("bus") == 300, "the master-bound bus is aligned with the master");
}

// Record-on-signal: feeds a mono signal through a one-track engine in blocks and returns what was kept.
struct SignalRun { std::vector<float> kept; int takes = 0; RecEngine::TakeInfo take0; bool waiting = false; uint64_t lost = 0; };
static SignalRun runSignal (RecEngine& e, const std::vector<float>& sig, int block, int64_t allocsBefore)
{
    SignalRun out;
    Capture cap;
    for (size_t f = 0; f < sig.size(); f += (size_t) block)
    {
        const int n = (int) std::min<size_t> ((size_t) block, sig.size() - f);
        const float* ch[1] = { sig.data() + f };
        { RtGuard g; e.process (ch, 1, n); }
        e.drain (0, cap);
    }
    CHECK (gAllocs.load() == allocsBefore, "the audio thread never allocates while waiting or at the trigger");
    out.waiting = e.waitingForSignal (0);
    e.stop();
    e.drain (0, cap);
    out.kept = cap.data;
    out.takes = e.takeCount (0);
    if (out.takes > 0) out.take0 = e.takeInfo (0, 0);
    out.lost = e.status (0).lostFrames;
    return out;
}

// Silence with a faint noise floor, then a ramped attack into a loud tone: the TS reference rule (findSignalTrigger) decides
// trigger and keep-from; the native recorder must keep exactly sig[keepFrom ..] and place the take at keepFrom.
static void testSignalTriggerKeepsPreRoll (int block)
{
    std::printf ("record-on-signal keeps the attack with pre-roll, block %d\n", block);
    const int total = 30000, attack = 9900;
    std::vector<float> sig ((size_t) total);
    for (int i = 0; i < total; ++i)
    {
        const float noise = ((i * 7919) % 13 - 6) * 0.0001f;                       // |x| <= 0.0006, far below -24 dB
        const float env = i < attack ? 0.0f : std::min (1.0f, (float) (i - attack) / 200.0f);
        sig[(size_t) i] = noise + env * 0.5f * std::sin ((float) i * 0.05f + 1.0f);
    }
    const float thr = std::pow (10.0f, -24.0f / 20.0f);
    const int pre = 480;
    int trig = -1;
    for (int i = 0; i < total; ++i) if (std::fabs (sig[(size_t) i]) >= thr) { trig = i; break; }
    CHECK (trig > attack && trig - pre < attack, "fixture: the trigger is inside the attack, pre-roll reaches before it");
    const int keepFrom = std::max (0, trig - pre);

    RecEngine e;
    CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
    CHECK (e.setRecordOnSignal (0, true, thr, pre).empty(), "settings accepted");
    CHECK (e.recordOnSignal (0), "record-on-signal is on");
    e.setArmed (0, true);
    CHECK (e.start() == 1, "armed track starts");
    CHECK (e.waitingForSignal (0), "waiting before any input");
    CHECK (! e.setRecordOnSignal (0, false, thr, pre).empty(), "settings are refused while recording");
    const SignalRun r = runSignal (e, sig, block, gAllocs.load());
    CHECK (! r.waiting, "no longer waiting after the trigger");
    CHECK (r.takes == 1, "one take");
    CHECK (r.take0.timelinePos == keepFrom, "take starts at trigger minus pre-roll");
    CHECK (r.lost == 0, "nothing lost");
    CHECK (r.kept.size() == (size_t) (total - keepFrom), "kept from keep-from to the end");
    bool same = r.kept.size() == (size_t) (total - keepFrom);
    for (size_t i = 0; same && i < r.kept.size(); ++i) same = r.kept[i] == sig[(size_t) keepFrom + i];
    CHECK (same, "kept audio is the input exactly, including the whole attack");
}

static void testSignalEdges()
{
    std::printf ("record-on-signal edges\n");
    const float thr = std::pow (10.0f, -24.0f / 20.0f);
    // Trigger earlier than the pre-roll: keep-from floors at the first frame (0).
    {
        std::vector<float> sig (5000, 0.0f);
        for (size_t i = 100; i < sig.size(); ++i) sig[i] = 0.5f;
        RecEngine e;
        CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
        CHECK (e.setRecordOnSignal (0, true, thr, 4800).empty(), "settings");
        e.setArmed (0, true);
        e.start();
        const SignalRun r = runSignal (e, sig, 64, gAllocs.load());
        CHECK (r.take0.timelinePos == 0 && r.kept.size() == sig.size(), "keep-from floors at 0");
    }
    // Never reaching the threshold keeps nothing and stays waiting.
    {
        std::vector<float> sig (5000, 0.01f);
        RecEngine e;
        CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
        CHECK (e.setRecordOnSignal (0, true, thr, 480).empty(), "settings");
        e.setArmed (0, true);
        e.start();
        const SignalRun r = runSignal (e, sig, 480, gAllocs.load());
        CHECK (r.waiting && r.takes == 0 && r.kept.empty(), "quiet input keeps nothing");
    }
    // Pre-roll 0 keeps from the trigger sample itself.
    {
        std::vector<float> sig (3000, 0.0f);
        for (size_t i = 1234; i < sig.size(); ++i) sig[i] = -0.9f;
        RecEngine e;
        CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
        CHECK (e.setRecordOnSignal (0, true, thr, 0).empty(), "settings");
        e.setArmed (0, true);
        e.start();
        const SignalRun r = runSignal (e, sig, 480, gAllocs.load());
        CHECK (r.take0.timelinePos == 1234 && r.kept.size() == sig.size() - 1234, "no pre-roll keeps from the trigger");
    }
    // Punch-in floors the pre-roll: nothing before the punch-in is ever kept.
    {
        std::vector<float> sig (6000, 0.0f);
        for (size_t i = 1200; i < sig.size(); ++i) sig[i] = 0.5f;
        RecEngine e;
        CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
        RecEngine::Window w;
        w.punchIn = 1000;
        CHECK (e.setWindow (w).empty(), "window");
        CHECK (e.setRecordOnSignal (0, true, thr, 480).empty(), "settings");
        e.setArmed (0, true);
        e.start();
        const SignalRun r = runSignal (e, sig, 128, gAllocs.load());
        CHECK (r.take0.timelinePos == 1000 && r.kept.size() == sig.size() - 1000, "pre-roll stops at the punch-in");
    }
    // Invalid settings or disabled: an ordinary armed record (no take is silently dropped).
    {
        RecEngine e;
        CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
        CHECK (! e.setRecordOnSignal (0, true, NAN, 480).empty(), "NaN threshold refused");
        CHECK (! e.setRecordOnSignal (0, true, 2.0f, 480).empty(), "threshold above 0 dBFS refused");
        CHECK (! e.setRecordOnSignal (0, true, thr, kMaxPreRollFrames + 1).empty(), "pre-roll over the cap refused");
        CHECK (! e.recordOnSignal (0), "invalid settings leave an ordinary record");
        e.setArmed (0, true);
        e.start();
        CHECK (! e.waitingForSignal (0), "not waiting");
        std::vector<float> sig (2000, 0.001f);
        const SignalRun r = runSignal (e, sig, 480, gAllocs.load());
        CHECK (r.kept.size() == sig.size() && r.take0.timelinePos == 0, "everything kept");
    }
    // Record-safe refuses to arm natively; turning it on disarms.
    {
        RecEngine e;
        CHECK (e.configure ({ cfg ({ 0 }) }, 1).empty(), "configure");
        CHECK (e.setArmed (0, true), "arm");
        e.setRecordSafe (0, true);
        CHECK (e.isRecordSafe (0) && ! e.isArmed (0), "record-safe disarms");
        CHECK (! e.setArmed (0, true) && ! e.isArmed (0), "record-safe refuses to arm");
        CHECK (e.start() == 0, "nothing records");
        e.stop();
        CHECK (e.setArmed (0, false), "disarm always works");
        e.setRecordSafe (0, false);
        CHECK (e.setArmed (0, true) && e.isArmed (0), "arms again once record-safe is off");
    }
}

int main()
{
    testSignalTriggerKeepsPreRoll (64);
    testSignalTriggerKeepsPreRoll (480);
    testSignalTriggerKeepsPreRoll (4096);
    testSignalEdges();
    testTapRules();
    testTrackTapExact (64);
    testTrackTapExact (512);
    testTrackTapExact (4096);
    testBusTap();
    testMasterPrintSilencesTarget (128);
    testMasterPrintSilencesTarget (4096);
    testSlotReuseDropsTap();
    testTapFollowsPdc();
    testPunchExact (64);
    testPunchExact (480);
    testPunchExact (4096);
    testPunchOnBlockEdges();
    testPreRollNegativeOrigin();
    testLoopTakes (64);
    testLoopTakes (480);
    testLoopWithPunch();
    testWindowRules();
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
