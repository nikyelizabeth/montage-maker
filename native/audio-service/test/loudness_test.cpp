// DAW-GAP-MT1: loudness / true-peak analysis (src/Loudness.h) and the master-output tap (src/MeterTap.h). No JUCE, no device.
//   mm-loudness-test.exe   runs every test, exit code 0 = all passed
// The EBU Tech 3341 / 3342 cases are synthesised here from their published definitions (stereo 1 kHz sine segments at the
// stated dBFS levels and durations) instead of reading the EBU WAV files, so the fixtures are exact and need no download.
// Expected values and tolerances are the published ones; every case prints got / expected / error for the report.
#include "../src/Loudness.h"
#include "../src/RtEngine.h"

#include <cstdio>
#include <cstdlib>
#include <new>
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

static const double kPi = 3.14159265358979323846;

// Stereo sine (same signal in both channels), phase-continuous across segments of {seconds, dBFS peak level}.
struct Seg { double seconds, db; };
static std::vector<float> sineSegments (double fs, double hz, const std::vector<Seg>& segs, double phase0 = 0.0)
{
    std::vector<float> out;
    double ph = phase0;
    const double inc = 2.0 * kPi * hz / fs;
    for (const auto& s : segs)
    {
        const double a = std::pow (10.0, s.db / 20.0);
        const int64_t n = (int64_t) std::llround (s.seconds * fs);
        for (int64_t i = 0; i < n; ++i)
        {
            const float v = (float) (a * std::sin (ph));
            out.push_back (v);
            out.push_back (v);
            ph += inc;
            if (ph > 2.0 * kPi) ph -= 2.0 * kPi;
        }
    }
    return out;
}

// Feeds in irregular pieces, as the tap drain does.
static void feed (mmloud::Meter& m, const std::vector<float>& lr)
{
    const int frames = (int) (lr.size() / 2);
    static const int pieces[] = { 480, 1, 4096, 333, 8192, 64 };
    int off = 0, k = 0;
    while (off < frames)
    {
        const int n = std::min (pieces[k++ % 6], frames - off);
        m.process (lr.data() + 2 * off, n);
        off += n;
    }
}

struct Row { const char* name; const char* what; double got, expected, tolLo, tolHi; };
static std::vector<Row> gRows;
static void expect (const char* name, const char* what, double got, double expected, double tolLo, double tolHi)
{
    gRows.push_back ({ name, what, got, expected, tolLo, tolHi });
    const double err = got - expected;
    const bool ok = std::isfinite (got) && err >= -tolLo && err <= tolHi;
    std::printf ("  %-34s %-12s got %8.3f expected %8.3f error %+7.3f (tolerance -%.1f/+%.1f) %s\n", name, what, got, expected, err, tolLo, tolHi, ok ? "ok" : "FAIL");
    if (! ok) ++gFailed;
}

// ---- EBU Tech 3341 (minimum requirements; stereo cases 1-5) ----
static void testTech3341()
{
    std::printf ("EBU Tech 3341 cases 1-5 (M, S, I within +-0.1 LU), 48 kHz\n");
    const double fs = 48000.0;
    {
        mmloud::Meter m; m.prepare (fs);
        feed (m, sineSegments (fs, 1000.0, { { 20.0, -23.0 } }));
        const auto r = m.read();
        expect ("3341-1 -23 dBFS 20 s", "M", r.momentary, -23.0, 0.1, 0.1);
        expect ("3341-1 -23 dBFS 20 s", "S", r.shortTerm, -23.0, 0.1, 0.1);
        expect ("3341-1 -23 dBFS 20 s", "I", r.integrated, -23.0, 0.1, 0.1);
    }
    {
        mmloud::Meter m; m.prepare (fs);
        feed (m, sineSegments (fs, 1000.0, { { 20.0, -33.0 } }));
        const auto r = m.read();
        expect ("3341-2 -33 dBFS 20 s", "M", r.momentary, -33.0, 0.1, 0.1);
        expect ("3341-2 -33 dBFS 20 s", "S", r.shortTerm, -33.0, 0.1, 0.1);
        expect ("3341-2 -33 dBFS 20 s", "I", r.integrated, -33.0, 0.1, 0.1);
    }
    {
        mmloud::Meter m; m.prepare (fs);
        feed (m, sineSegments (fs, 1000.0, { { 10.0, -36.0 }, { 60.0, -23.0 }, { 10.0, -36.0 } }));
        expect ("3341-3 -36/-23/-36", "I", m.read().integrated, -23.0, 0.1, 0.1);
    }
    {
        mmloud::Meter m; m.prepare (fs);
        feed (m, sineSegments (fs, 1000.0, { { 10.0, -72.0 }, { 10.0, -36.0 }, { 20.0, -23.0 }, { 10.0, -36.0 }, { 10.0, -72.0 } }));
        expect ("3341-4 -72/-36/-23/-36/-72", "I", m.read().integrated, -23.0, 0.1, 0.1);
    }
    {
        mmloud::Meter m; m.prepare (fs);
        feed (m, sineSegments (fs, 1000.0, { { 20.0, -26.0 }, { 20.1, -20.0 }, { 20.0, -26.0 } }));
        expect ("3341-5 -26/-20/-26", "I", m.read().integrated, -23.0, 0.1, 0.1);
    }
    // Other sample rates: the K-weighting is designed per rate.
    for (double rate : { 44100.0, 96000.0, 192000.0 })
    {
        mmloud::Meter m; m.prepare (rate);
        feed (m, sineSegments (rate, 1000.0, { { 20.0, -23.0 } }));
        char name[64]; std::snprintf (name, sizeof name, "3341-1 at %.1f kHz", rate / 1000.0);
        expect (name, "I", m.read().integrated, -23.0, 0.1, 0.1);
    }
}

// ---- window lengths: a periodic signal whose period equals the window gives a constant reading ----
static void testWindows()
{
    std::printf ("Windows: M over exactly 400 ms, S over exactly 3 s (constant reading for a signal with that period, +-0.1 LU)\n");
    const double fs = 48000.0;
    // expected: 10*log10 of the mean of the two segment mean squares (stereo 1 kHz sine: level = 20*log10(peak))
    const double expected = 10.0 * std::log10 ((std::pow (10.0, -20.0 / 10.0) + std::pow (10.0, -30.0 / 10.0)) / 2.0);
    {
        std::vector<Seg> segs;
        for (int i = 0; i < 10; ++i) { segs.push_back ({ 1.5, -20.0 }); segs.push_back ({ 1.5, -30.0 }); }
        const auto sig = sineSegments (fs, 1000.0, segs);
        mmloud::Meter m; m.prepare (fs);
        double lo = 1e9, hi = -1e9;
        const int step = 4800;
        for (int off = 0; off < (int) sig.size() / 2; off += step)
        {
            m.process (sig.data() + 2 * off, step);
            if (off >= 3 * 48000) { const double s = m.read().shortTerm; lo = std::min (lo, s); hi = std::max (hi, s); }
        }
        expect ("S, 1.5 s -20 / 1.5 s -30 dBFS", "S min", lo, expected, 0.1, 0.1);
        expect ("S, 1.5 s -20 / 1.5 s -30 dBFS", "S max", hi, expected, 0.1, 0.1);
    }
    {
        std::vector<Seg> segs;
        for (int i = 0; i < 50; ++i) { segs.push_back ({ 0.2, -20.0 }); segs.push_back ({ 0.2, -30.0 }); }
        const auto sig = sineSegments (fs, 1000.0, segs);
        mmloud::Meter m; m.prepare (fs);
        double lo = 1e9, hi = -1e9;
        const int step = 4800;
        for (int off = 0; off < (int) sig.size() / 2; off += step)
        {
            m.process (sig.data() + 2 * off, step);
            if (off >= 48000) { const double s = m.read().momentary; lo = std::min (lo, s); hi = std::max (hi, s); }
        }
        expect ("M, 0.2 s -20 / 0.2 s -30 dBFS", "M min", lo, expected, 0.1, 0.1);
        expect ("M, 0.2 s -20 / 0.2 s -30 dBFS", "M max", hi, expected, 0.1, 0.1);
    }
    {
        mmloud::Meter m; m.prepare (fs);
        feed (m, sineSegments (fs, 1000.0, { { 5.0, -90.0 } }));
        const auto r = m.read();
        CHECK (! std::isfinite (r.integrated), "below the absolute gate: no integrated value");
        CHECK (r.lra == 0.0, "below the absolute gate: no range");
        std::printf ("  -90 dBFS only: integrated %s, LRA %.1f\n", std::isfinite (r.integrated) ? "finite" : "none (gated)", r.lra);
    }
}

// ---- EBU Tech 3342 (loudness range; cases 1-4, +-1 LU) ----
static void testTech3342()
{
    std::printf ("EBU Tech 3342 cases 1-4 (LRA within +-1 LU), 48 kHz\n");
    const double fs = 48000.0;
    struct Case { const char* name; std::vector<Seg> segs; double lra; };
    const Case cases[] = {
        { "3342-1 -20/-30 dBFS 20 s each", { { 20.0, -20.0 }, { 20.0, -30.0 } }, 10.0 },
        { "3342-2 -20/-15 dBFS 20 s each", { { 20.0, -20.0 }, { 20.0, -15.0 } }, 5.0 },
        { "3342-3 -40/-20 dBFS 20 s each", { { 20.0, -40.0 }, { 20.0, -20.0 } }, 20.0 },
        { "3342-4 -50/-35/-20/-35/-50", { { 20.0, -50.0 }, { 20.0, -35.0 }, { 20.0, -20.0 }, { 20.0, -35.0 }, { 20.0, -50.0 } }, 15.0 },
    };
    for (const auto& c : cases)
    {
        mmloud::Meter m; m.prepare (fs);
        feed (m, sineSegments (fs, 1000.0, c.segs));
        expect (c.name, "LRA", m.read().lra, c.lra, 1.0, 1.0);
    }
}

// ---- true peak (Tech 3341 cases 15-19 style: inter-sample peaks of known amplitude; tolerance +0.2 / -0.4 dB) ----
static void testTruePeak()
{
    std::printf ("True peak: sines whose samples miss the crest (expected = sine amplitude, tolerance -0.4/+0.2 dB)\n");
    struct Case { double fs, hz, phase, db; };
    const Case cases[] = {
        { 48000.0, 12000.0, kPi / 4.0, -6.0 },  // fs/4 at 45 deg: every sample at 0.707 of the crest (sample peak -3 dB low)
        { 48000.0, 1000.0, 0.1, 0.0 },
        { 48000.0, 5000.0, 0.3, -3.0 },
        { 48000.0, 9600.0, kPi / 5.0, -6.0 },   // fs/5
        { 48000.0, 15000.0, 0.7, -6.0 },
        { 48000.0, 19000.0, 0.2, -6.0 },
        { 44100.0, 11025.0, kPi / 4.0, -6.0 },  // fs/4 at 44.1 kHz
        { 96000.0, 24000.0, kPi / 4.0, -6.0 },  // 2x oversampling at 96 kHz
        { 96000.0, 19000.0, 0.4, -6.0 },
        { 192000.0, 997.0, 0.4, -1.0 },         // 1x at 192 kHz: the samples are dense enough
    };
    for (const auto& c : cases)
    {
        mmloud::Meter m; m.prepare (c.fs);
        auto sig = sineSegments (c.fs, c.hz, { { 1.0, c.db } }, c.phase);
        // 20 ms raised-cosine fade-in: a sine switched on abruptly is a step, and the interpolator's ringing on that step is a
        // real (but different) inter-sample peak. The case measures the steady sine.
        const int fade = (int) (0.02 * c.fs);
        for (int i = 0; i < fade; ++i)
        {
            const float w = (float) (0.5 - 0.5 * std::cos (kPi * (double) i / (double) fade));
            sig[(size_t) (2 * i)] *= w; sig[(size_t) (2 * i + 1)] *= w;
        }
        feed (m, sig);
        const auto r = m.read();
        char name[80]; std::snprintf (name, sizeof name, "TP %.0f Hz @ %.1f kHz (%dx)", c.hz, c.fs / 1000.0, m.oversampling());
        expect (name, "dBTP", mmloud::dbOf (std::max (r.truePeak[0], r.truePeak[1])), c.db, 0.4, 0.2);
        if (c.hz == 12000.0) std::printf ("    (sample peak of that case %.2f dBFS)\n", mmloud::dbOf (r.samplePeak[0]));
    }
    {
        // A single full-scale sample: the true peak never reads below the sample peak.
        mmloud::Meter m; m.prepare (48000.0);
        std::vector<float> lr (2 * 4800, 0.0f);
        lr[2 * 100] = 1.0f; lr[2 * 100 + 1] = -0.5f;
        feed (m, lr);
        const auto r = m.read();
        CHECK (r.truePeak[0] >= 1.0 && r.truePeak[1] >= 0.5, "true peak >= sample peak");
        CHECK (r.samplePeak[0] == 1.0 && r.samplePeak[1] == 0.5, "sample peak per channel");
    }
}

// ---- the tap: what the audio thread copies is exactly the output, whole blocks, nothing on the audio thread allocates ----
using namespace mmrt;
static Clip sineClip (int64_t start, int64_t len, float f, float a) { Clip c; c.start = start; c.length = len; c.source = Source::Sine; c.freq = f; c.amp = a; return c; }
static GraphSpec sineGraph (float amp)
{
    GraphSpec g;
    TrackSpec t; t.id = "a"; t.gain = 1.0f; t.pan = 0.0f; t.clips = { sineClip (0, (int64_t) 100000000, 1000.0f, amp) };
    g.tracks.push_back (t);
    return g;
}

static void testTapExact()
{
    std::printf ("Tap: the copied stream is bit-identical to the device output (blocks 64/480/1024), no allocation on the audio thread\n");
    for (int block : { 64, 480, 1024 })
    {
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (sineGraph (0.25f)).empty(), "graph");
        e.enableMasterTap (true);
        c.play (0);
        const int frames = 48000;
        std::vector<float> l ((size_t) block), r ((size_t) block), got, out;
        std::vector<float> tmp (2 * 8192);
        bool same = true;
        long allocs = 0;
        for (int off = 0; off < frames; off += block)
        {
            gAllocs = 0; gRtGuard = true;
            e.render (l.data(), r.data(), block);
            gRtGuard = false; allocs += gAllocs.load();
            for (int i = 0; i < block; ++i) { out.push_back (l[(size_t) i]); out.push_back (r[(size_t) i]); }
            if ((off / block) % 5 == 4) // drain irregularly
                for (int n; (n = e.masterTap.read (tmp.data(), 8192)) > 0;) got.insert (got.end(), tmp.begin(), tmp.begin() + 2 * n);
        }
        for (int n; (n = e.masterTap.read (tmp.data(), 8192)) > 0;) got.insert (got.end(), tmp.begin(), tmp.begin() + 2 * n);
        same = got.size() == out.size() && std::memcmp (got.data(), out.data(), sizeof (float) * out.size()) == 0;
        std::printf ("  block %4d: %zu frames copied, identical %s, drops %llu, allocations during render %ld\n", block, got.size() / 2, same ? "yes" : "NO",
                     (unsigned long long) e.masterTap.drops.load(), allocs);
        CHECK (same, "tap stream equals the output");
        CHECK (e.masterTap.drops.load() == 0, "nothing dropped while drained");
        CHECK (allocs == 0, "the tap allocates nothing on the audio thread");
    }
    {
        Engine e; e.setSampleRate (48000.0); Controller c (e);
        CHECK (c.setGraph (sineGraph (0.25f)).empty(), "graph");
        c.play (0);
        std::vector<float> l (512), r (512), tmp (2 * 512);
        for (int k = 0; k < 20; ++k) e.render (l.data(), r.data(), 512);
        CHECK (e.masterTap.read (tmp.data(), 512) == 0 && e.masterTap.written.load() == 0, "tap off: nothing is copied");
    }
}

// Back-pressure: the consumer stalls; the audio thread drops whole blocks and counts them, then recovers.
static void testTapFlood()
{
    std::printf ("Tap flood: consumer stalled for 10 s of audio, then drained (whole blocks dropped and counted, stream resumes)\n");
    Engine e; e.setSampleRate (48000.0); Controller c (e);
    CHECK (c.setGraph (sineGraph (0.1f)).empty(), "graph");
    e.enableMasterTap (true);
    c.play (0);
    const int block = 480;
    std::vector<float> l ((size_t) block), r ((size_t) block), tmp (2 * 8192);
    long allocs = 0;
    const int blocks = 48000 * 10 / block;
    for (int k = 0; k < blocks; ++k)
    {
        gAllocs = 0; gRtGuard = true;
        e.render (l.data(), r.data(), block);
        gRtGuard = false; allocs += gAllocs.load();
    }
    const uint64_t drops = e.masterTap.drops.load(), dropped = e.masterTap.droppedFrames.load(), written = e.masterTap.written.load();
    uint64_t read = 0;
    for (int n; (n = e.masterTap.read (tmp.data(), 8192)) > 0;) read += (uint64_t) n;
    std::printf ("  rendered %d frames: written %llu, read %llu, dropped %llu frames in %llu blocks, allocations %ld\n", blocks * block,
                 (unsigned long long) written, (unsigned long long) read, (unsigned long long) dropped, (unsigned long long) drops, allocs);
    CHECK (written + dropped == (uint64_t) blocks * block, "every frame is either copied or counted as dropped");
    CHECK (read == written, "everything copied is read");
    CHECK (written <= MeterTap::kFrames && dropped % block == 0, "whole blocks dropped once the ring is full");
    CHECK (drops > 0, "the flood was detected");
    CHECK (allocs == 0, "no allocation under back-pressure");
    // recovery
    for (int k = 0; k < 10; ++k) e.render (l.data(), r.data(), block);
    uint64_t again = 0;
    for (int n; (n = e.masterTap.read (tmp.data(), 8192)) > 0;) again += (uint64_t) n;
    CHECK (again == (uint64_t) 10 * block && e.masterTap.drops.load() == drops, "after draining nothing more is dropped");
    std::printf ("  after drain: %llu frames copied, drops unchanged %s\n", (unsigned long long) again, e.masterTap.drops.load() == drops ? "yes" : "NO");
}

// Concurrency: the audio thread renders unpaced while another thread drains and measures; whatever is copied is consistent.
static void testTapConcurrent()
{
    std::printf ("Tap concurrency: unpaced producer vs draining analyser thread, 60 s of audio at block 128\n");
    Engine e; e.setSampleRate (48000.0); Controller c (e);
    CHECK (c.setGraph (sineGraph (std::pow (10.0f, -23.0f / 20.0f))).empty(), "graph");
    e.enableMasterTap (true);
    c.play (0);
    std::atomic<bool> done { false };
    mmloud::Meter m; m.prepare (48000.0);
    uint64_t read = 0;
    std::thread consumer ([&] {
        std::vector<float> tmp (2 * 8192);
        for (;;)
        {
            const bool last = done.load();
            int n;
            while ((n = e.masterTap.read (tmp.data(), 8192)) > 0) { m.process (tmp.data(), n); read += (uint64_t) n; }
            if (last) break;
            std::this_thread::sleep_for (std::chrono::milliseconds (2));
        }
    });
    const int block = 128, blocks = 48000 * 60 / block;
    std::vector<float> l ((size_t) block), r ((size_t) block);
    for (int k = 0; k < blocks; ++k) e.render (l.data(), r.data(), block);
    done = true;
    consumer.join();
    const auto rd = m.read();
    std::printf ("  written %llu, read %llu, dropped %llu frames; integrated %.2f LUFS (engine sine -23 dBFS, pan law applied)\n",
                 (unsigned long long) e.masterTap.written.load(), (unsigned long long) read, (unsigned long long) e.masterTap.droppedFrames.load(), rd.integrated);
    CHECK (read == e.masterTap.written.load(), "everything written was read");
    CHECK (read + e.masterTap.droppedFrames.load() == (uint64_t) blocks * block, "frames accounted for");
    CHECK (std::isfinite (rd.integrated), "analysis produced a value");
}

int main()
{
    std::setvbuf (stdout, nullptr, _IONBF, 0);
    testTech3341();
    testWindows();
    testTech3342();
    testTruePeak();
    testTapExact();
    testTapFlood();
    testTapConcurrent();
    std::printf ("%s (%d failure%s)\n", gFailed == 0 ? "ALL PASSED" : "FAILED", gFailed, gFailed == 1 ? "" : "s");
    return gFailed == 0 ? 0 : 1;
}
