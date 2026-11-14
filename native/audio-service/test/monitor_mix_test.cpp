// Headless tests for input monitoring, cue mixes and talkback (src/MonitorMix.h, MX-2). No JUCE, no device.
//   mm-monitor-mix-test.exe   runs every test, exit code 0 = all passed
#include "../src/MonitorMix.h"
#include "../src/RtEngine.h"
#include "../src/GraphWorkers.h"

#include <cstring>
#include <cstdio>
#include <cstdlib>
#include <new>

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
static bool nearf (float a, float b, float e = 1e-5f) { return std::abs (a - b) <= e; }

using namespace mmmon;

constexpr int N = 64;
// Fixture: 4 device inputs (constant 0.5, 0.25, 0.1, 0.2), 4 device outputs, main bus.
struct Rig
{
    MonitorMix m;
    float inBuf[4][N], outBuf[4][N], mainL[N], mainR[N];
    const float* in[4];
    float* out[4];
    Rig()
    {
        const float v[4] = { 0.5f, 0.25f, 0.1f, 0.2f };
        for (int c = 0; c < 4; ++c) { in[c] = inBuf[c]; out[c] = outBuf[c]; for (int i = 0; i < N; ++i) inBuf[c][i] = v[c]; }
    }
    void run (int blocks = 1)
    {
        for (int b = 0; b < blocks; ++b)
        {
            for (int c = 0; c < 4; ++c) std::fill (outBuf[c], outBuf[c] + N, 0.0f);
            std::fill (mainL, mainL + N, 0.0f);
            std::fill (mainR, mainR + N, 0.0f);
            gRtGuard = true;
            m.process (in, 4, N, out, 4, mainL, mainR);
            gRtGuard = false;
        }
    }
    bool silent() const
    {
        for (int i = 0; i < N; ++i) if (mainL[i] != 0 || mainR[i] != 0 || outBuf[0][i] != 0 || outBuf[1][i] != 0 || outBuf[2][i] != 0 || outBuf[3][i] != 0) return false;
        return true;
    }
};

static void testOffByDefault()
{
    std::printf ("test: monitoring is off until chosen\n");
    Rig r;
    r.m.setSourceInputs (0, 0, -1);
    r.m.setCueOutputs (0, 2, 3);
    r.m.setSend (0, 0, 1.0f, true, false, true, 0);
    r.run();
    CHECK (r.silent(), "mode Off: nothing reaches main or the cue");
    r.m.setSourceMode (0, Mode::Auto);
    r.run();
    CHECK (r.silent(), "Auto without arm: still silent");
    r.m.setSourceArmed (0, true);
    r.run();
    CHECK (nearf (r.mainL[5], 0.5f) && nearf (r.mainR[5], 0.5f), "Auto + armed: mono is centred on main (L = R = x)");
    CHECK (nearf (r.outBuf[2][5], 0.5f) && nearf (r.outBuf[3][5], 0.5f), "cue send reaches the cue pair");
    r.m.setSourceArmed (0, false);
    r.m.setSourceMode (0, Mode::Manual);
    r.run();
    CHECK (nearf (r.mainL[0], 0.5f), "Manual monitors without arm");
}

static void testPrePostPanMute()
{
    std::printf ("test: pre/post fader, pan, send mute, cue mute\n");
    Rig r;
    r.m.setSourceInputs (0, 0, -1);
    r.m.setSourceMode (0, Mode::Manual);
    r.m.setSourceGain (0, 0.5f);
    r.m.setCueOutputs (1, 2, 3);
    r.m.setCueOutputs (0, -1, -1);
    r.m.setSend (1, 0, 0.8f, true, false, true, 0);
    r.run();
    CHECK (nearf (r.outBuf[2][0], 0.5f * 0.5f * 0.8f), "post-fader send follows the fader");
    r.m.setSend (1, 0, 0.8f, false, false, true, 0);
    r.run();
    CHECK (nearf (r.outBuf[2][0], 0.5f * 0.8f), "pre-fader send ignores the fader");
    r.m.setSend (1, 0, 1.0f, false, false, false, 1.0f);
    r.run();
    CHECK (nearf (r.outBuf[2][0], 0.0f) && nearf (r.outBuf[3][0], 0.5f), "send pan hard right: left silent");
    r.m.setSourcePan (0, -1.0f);
    r.m.setSend (1, 0, 1.0f, false, false, true, 1.0f);
    r.run();
    CHECK (nearf (r.outBuf[2][0], 0.5f) && nearf (r.outBuf[3][0], 0.0f), "follow main pan: hard left");
    r.m.setSend (1, 0, 1.0f, false, true, true, 0);
    r.run();
    CHECK (nearf (r.outBuf[2][0], 0.0f) && nearf (r.outBuf[3][0], 0.0f), "send mute");
    r.m.setSend (1, 0, 1.0f, false, false, true, 0);
    r.m.setCueMute (1, true);
    r.run();
    CHECK (nearf (r.outBuf[2][0], 0.0f), "cue mute");
    r.m.setCueMute (1, false);
    CHECK (! r.m.setCueOutputs (2, 2, -1).empty(), "half-assigned cue output refused");
    CHECK (! r.m.setSourceInputs (99, 0, -1).empty(), "bad source refused");
}

static void testStereoSourcesTwoCues()
{
    std::printf ("test: stereo source feeds two cue mixes independently\n");
    Rig r;
    r.m.setSourceInputs (3, 0, 1); // inputs 0 (0.5) and 1 (0.25)
    r.m.setSourceMode (3, Mode::Manual);
    r.m.setCueOutputs (0, 0, 1);
    r.m.setCueOutputs (1, 2, 3);
    r.m.setSend (0, 3, 1.0f, true, false, true, 0);
    r.m.setSend (1, 3, 0.5f, true, false, true, 0);
    r.m.setCueLevel (1, 0.5f);
    r.run();
    CHECK (nearf (r.outBuf[0][1], 0.5f) && nearf (r.outBuf[1][1], 0.25f), "cue 0: L/R from the pair");
    CHECK (nearf (r.outBuf[2][1], 0.5f * 0.5f * 0.5f) && nearf (r.outBuf[3][1], 0.25f * 0.5f * 0.5f), "cue 1: own send and level");
}

static void testTalkback()
{
    std::printf ("test: talkback momentary, latch, auto-dim of the main mix\n");
    Rig r;
    r.m.setSourceInputs (0, 0, -1);
    r.m.setSourceMode (0, Mode::Manual);
    r.m.setCueOutputs (0, 2, 3);
    r.m.setCueOutputs (1, -1, -1);
    CHECK (r.m.setTalkback (2, 1.0f, false, true, -20.0f, 0x1).empty(), "talkback configured");
    r.run();
    CHECK (nearf (r.outBuf[2][0], 0.0f), "no talkback before the button");
    r.m.talkbackButton (true);
    r.run (4);
    CHECK (r.m.talkbackActive() && nearf (r.outBuf[2][3], 0.1f) && nearf (r.outBuf[3][3], 0.1f), "momentary: mic reaches cue 0 while held");
    CHECK (r.mainL[N - 1] < 0.5f * 0.11f, "main dimmed to -20 dB while talking");
    r.m.talkbackButton (false);
    r.run (4);
    CHECK (! r.m.talkbackActive() && nearf (r.outBuf[2][3], 0.0f), "released: mic gone");
    CHECK (nearf (r.mainL[N - 1], 0.5f), "main back to full level");
    r.m.setTalkback (2, 1.0f, true, false, -20.0f, 0x1);
    r.m.talkbackButton (true); r.m.talkbackButton (false);
    r.run();
    CHECK (r.m.talkbackActive() && nearf (r.outBuf[2][0], 0.1f), "latch: stays on after release");
    CHECK (nearf (r.mainL[0], 0.5f), "auto-dim off: main untouched");
    r.m.talkbackButton (true);
    r.run();
    CHECK (! r.m.talkbackActive(), "latch: second press turns it off");
    // talkback only to selected cues, and not through a muted one
    r.m.setCueOutputs (1, 0, 1);
    r.m.setTalkback (2, 1.0f, true, false, -20.0f, 0x1);
    r.m.talkbackButton (true);
    r.run();
    CHECK (nearf (r.outBuf[0][0], 0.0f), "unselected cue gets no talkback");
}

static void testLimiter()
{
    std::printf ("test: hearing-protection limiter\n");
    Rig r;
    for (int i = 0; i < N; ++i) r.inBuf[0][i] = 2.0f; // a loud burst
    r.m.setSourceInputs (0, 0, -1);
    r.m.setSourceMode (0, Mode::Manual);
    r.m.setCueOutputs (0, 2, 3);
    r.m.setSend (0, 0, 1.0f, true, false, true, 0);
    r.run();
    CHECK (nearf (r.outBuf[2][0], 2.0f), "limiter off by default");
    r.m.setCueLimiter (0, true, -6.0f);
    r.run (3);
    float peak = 0;
    for (int i = 0; i < N; ++i) peak = std::max (peak, std::max (std::abs (r.outBuf[2][i]), std::abs (r.outBuf[3][i])));
    CHECK (peak <= dbToGain (-6.0f) + 1e-4f, "peak never above the -6 dBFS ceiling");
    CHECK (r.mainL[0] > 1.0f, "main monitor bus is not limited by the cue limiter");
}

static void testLatencyAndWarnings()
{
    std::printf ("test: latency reporting and warnings\n");
    const auto l = monitoringLatency (96, 144, 48, 48000.0);
    CHECK (nearf ((float) l.inputMs, 2.0f) && nearf ((float) l.outputMs, 3.0f) && nearf ((float) l.extraMs, 1.0f) && nearf ((float) l.totalMs, 6.0f), "6 ms total at 48 kHz");
    CHECK (monitoringLatency (10, 10, 0, 0.0).totalMs == 0.0, "bad rate gives 0");
    CHECK (MonitorMix::warnings (true, true, true).size() == 2, "shared device + mic to speakers: two warnings");
    CHECK (MonitorMix::warnings (false, false, true).empty(), "headphones only: none");
}

static void testRealTimeSafety()
{
    std::printf ("test: no allocation on the audio thread, deterministic\n");
    Rig a, b;
    for (Rig* r : { &a, &b })
    {
        r->m.setSourceInputs (0, 0, 1); r->m.setSourceMode (0, Mode::Manual);
        r->m.setCueOutputs (0, 2, 3); r->m.setSend (0, 0, 0.7f, true, false, true, 0.3f);
        r->m.setCueLimiter (0, true); r->m.setTalkback (2, 1.0f, false, true, -12.0f, 1); r->m.talkbackButton (true);
    }
    gAllocs = 0;
    a.run (200); b.run (200);
    CHECK (gAllocs.load() == 0, "0 allocations in 400 blocks");
    bool same = true;
    for (int i = 0; i < N; ++i) same = same && a.outBuf[2][i] == b.outBuf[2][i] && a.mainL[i] == b.mainL[i];
    CHECK (same, "two identical runs are bit-identical");
}

static void testMonitorSection()
{
    std::printf ("test: monitor section (trim/dim gain, mono check, mute) on the main bus only\n");
    Rig r;
    r.m.setSourceInputs (0, 0, 2); r.m.setSourceMode (0, Mode::Manual); // L = 0.5, R = 0.1
    r.m.setCueOutputs (0, 2, 3); r.m.setSend (0, 0, 1.0f, true, false, true, 0.0f);
    r.run (4);
    CHECK (nearf (r.mainL[N - 1], 0.5f) && nearf (r.mainR[N - 1], 0.1f), "default section is transparent");
    r.m.setMonitorSection (dbToGain (-20.0f), false);
    r.run (4);
    CHECK (nearf (r.mainL[N - 1], 0.05f, 1e-4f) && nearf (r.mainR[N - 1], 0.01f, 1e-4f), "dim -20 dB scales the main bus");
    CHECK (nearf (r.outBuf[2][N - 1], 0.5f), "cue is not affected by the monitor section");
    r.m.setMonitorSection (1.0f, true);
    r.run (4);
    CHECK (nearf (r.mainL[N - 1], 0.3f) && nearf (r.mainR[N - 1], 0.3f), "mono check folds to (L+R)/2");
    r.m.setMonitorSection (0.0f, false);
    r.run (4);
    CHECK (nearf (r.mainL[N - 1], 0.0f) && nearf (r.mainR[N - 1], 0.0f), "mute silences the main bus");
    r.m.setMonitorSection (1.0f, false);
    r.run (1);
    CHECK (r.mainL[0] < r.mainL[N - 1], "unmute ramps, no step");
}

constexpr int B = 64; // frames per block in the feedback tests
// MX-2i cp2: a simulated acoustic loop (speaker -> room gain -> mic, one block of delay) grows until the guard trips and mutes the speakers.
static void testFeedbackGuard()
{
    std::printf ("test: feedback guard trips on a growing loop, not on a normal signal\n");
    auto runLoop = [&] (float loopGain, bool toSpeakers, bool autoMute, bool& trippedOut, float& lastPeak, int& tripBlock) {
        MonitorMix m;
        m.setSourceInputs (0, 0, -1);
        m.setSourceMode (0, Mode::Manual);
        m.setSourceMainLevel (0, toSpeakers ? 1.0f : 0.0f);
        m.setFeedbackGuard (autoMute);
        float mic[B], spkL[B] = {}, spkR[B] = {};
        const float* in[1] = { mic };
        uint32_t rng = 12345u;
        tripBlock = -1;
        lastPeak = 0.0f;
        for (int b = 0; b < 1500; ++b)
        {
            for (int i = 0; i < B; ++i)
            {
                rng = rng * 1664525u + 1013904223u;
                const float noise = ((float) (rng >> 9) / 8388608.0f - 1.0f) * 0.001f;
                mic[i] = loopGain * spkL[i] + noise;
            }
            std::fill (spkL, spkL + B, 0.0f); std::fill (spkR, spkR + B, 0.0f);
            gRtGuard = true;
            m.process (in, 1, B, nullptr, 0, spkL, spkR);
            gRtGuard = false;
            if (tripBlock < 0 && m.feedbackTripped()) tripBlock = b;
            if (tripBlock >= 0 && ! autoMute) break; // without auto-mute the loop would run away: stop the simulation at the report
            lastPeak = 0.0f;
            for (int i = 0; i < B; ++i) lastPeak = std::max (lastPeak, std::abs (spkL[i]));
        }
        trippedOut = m.feedbackTripped();
        if (trippedOut) { m.clearFeedback(); CHECK (! m.feedbackTripped(), "clearFeedback re-arms the guard"); }
    };
    bool tripped = false; float peak = 0.0f; int tb = -1;
    gAllocs.store (0);
    runLoop (1.06f, true, true, tripped, peak, tb);
    CHECK (tripped, "a growing loop trips the guard");
    CHECK (tb > 8 * 2048 / B - 2, "it needs the full history (no instant trip)");
    CHECK (peak < 0.05f, "auto-mute silences the speakers after the trip");
    CHECK (gAllocs.load() == 0, "no allocation in the detector");
    runLoop (1.06f, true, false, tripped, peak, tb);
    CHECK (tripped, "without auto-mute it still reports");
    runLoop (0.0f, true, true, tripped, peak, tb);
    CHECK (! tripped, "noise only (no loop) does not trip");
    runLoop (0.9f, true, true, tripped, peak, tb);
    CHECK (! tripped, "a decaying loop (gain < 1) does not trip");
    runLoop (1.06f, false, true, tripped, peak, tb);
    CHECK (! tripped, "a mic that does not reach the speakers is not watched");
    // a steady loud tone is not feedback
    MonitorMix m;
    m.setSourceInputs (0, 0, -1); m.setSourceMode (0, Mode::Manual);
    float mic[B], l[B], r[B]; const float* in[1] = { mic };
    for (int b = 0; b < 800; ++b)
    {
        for (int i = 0; i < B; ++i) mic[i] = 0.3f * std::sin (0.05f * (float) (b * B + i));
        std::fill (l, l + B, 0.0f); std::fill (r, r + B, 0.0f);
        m.process (in, 1, B, nullptr, 0, l, r);
    }
    CHECK (! m.feedbackTripped(), "a steady loud tone does not trip");
}

static void testSoloBusIntoMonitor()
{
    std::printf ("test: solo bus joins the main monitor bus with the section gain and mono, cues untouched\n");
    Rig r;
    float sl[N], sr[N];
    for (int i = 0; i < N; ++i) { sl[i] = 0.4f; sr[i] = 0.2f; }
    r.m.setCueOutputs (0, 2, 3);
    for (int b = 0; b < 4; ++b)
    {
        for (int c = 0; c < 4; ++c) std::fill (r.outBuf[c], r.outBuf[c] + N, 0.0f);
        std::fill (r.mainL, r.mainL + N, 0.0f); std::fill (r.mainR, r.mainR + N, 0.0f);
        r.m.process (r.in, 4, N, r.out, 4, r.mainL, r.mainR, sl, sr);
    }
    CHECK (nearf (r.mainL[N - 1], 0.4f) && nearf (r.mainR[N - 1], 0.2f), "solo bus reaches the main monitor bus at unity section gain");
    CHECK (nearf (r.outBuf[2][N - 1], 0.0f), "cue pair gets nothing from the solo bus");
    r.m.setMonitorSection (0.5f, true);
    for (int b = 0; b < 4; ++b)
    {
        std::fill (r.mainL, r.mainL + N, 0.0f); std::fill (r.mainR, r.mainR + N, 0.0f);
        r.m.process (r.in, 4, N, r.out, 4, r.mainL, r.mainR, sl, sr);
    }
    CHECK (nearf (r.mainL[N - 1], 0.15f) && nearf (r.mainR[N - 1], 0.15f), "section gain and mono check apply to the solo bus");
}

// ---- MX-2i cp1c: AFL/PFL solo bus tap in the engine (RtEngine.h) -------------------------------------------------------------------
struct TapOut { std::vector<float> l, r, sl, sr; bool soloSeen = false, soloNullWhenOff = true; };

static mmrt::TrackSpec sineTrack (const char* id, float freq, float gain, float pan)
{
    mmrt::TrackSpec t; t.id = id; t.gain = gain; t.pan = pan;
    mmrt::Clip k; k.start = 0; k.length = 480000; k.source = mmrt::Source::Sine; k.freq = freq; k.amp = 0.5f; t.clips.push_back (k);
    return t;
}

static mmrt::GraphSpec tapGraph (bool onlyB, float bGain)
{
    mmrt::GraphSpec g;
    if (! onlyB) g.tracks.push_back (sineTrack ("a", 220.0f, 1.0f, 0.0f));
    g.tracks.push_back (sineTrack ("b", 440.0f, bGain, 0.3f));
    if (! onlyB) g.tracks.push_back (sineTrack ("c", 660.0f, 0.8f, -0.4f));
    return g;
}

// tapMode applies to track "b" from block `tapFrom` on; swapAt >= 0 re-publishes the graph at that block (a crossfade runs).
static TapOut runTap (const mmrt::GraphSpec& g, int workers, int tapMode, int tapFrom, int swapAt)
{
    using namespace mmrt;
    const int block = 480, blocks = 40;
    Engine e; e.setSampleRate (48000.0);
    if (workers > 0) CHECK (e.setWorkerHost (std::make_unique<GraphWorkers> (e, workers, false)), "pool installed");
    Controller c (e);
    CHECK (c.setGraph (g).empty(), "setGraph");
    CHECK (c.play (0).empty(), "play");
    TapOut o;
    std::vector<float> l ((size_t) block), r ((size_t) block);
    for (int b = 0; b < blocks; ++b)
    {
        if (b == tapFrom && tapMode > 0) { ParamUpdate u; u.tap = (uint8_t) tapMode; CHECK (c.setTrack ("b", u).empty(), "tap set"); }
        if (b == swapAt) CHECK (c.setGraph (g).empty(), "swap graph");
        e.render (l.data(), r.data(), block);
        o.l.insert (o.l.end(), l.begin(), l.end());
        o.r.insert (o.r.end(), r.begin(), r.end());
        const float* sl = e.soloL();
        const float* sr = e.soloR();
        if (sl != nullptr && sr != nullptr)
        {
            o.soloSeen = true;
            o.sl.insert (o.sl.end(), sl, sl + block);
            o.sr.insert (o.sr.end(), sr, sr + block);
        }
        else
        {
            if (tapMode > 0 && b >= tapFrom) o.soloNullWhenOff = false; // a tapped block must expose the bus
            o.sl.insert (o.sl.end(), (size_t) block, 0.0f);
            o.sr.insert (o.sr.end(), (size_t) block, 0.0f);
        }
    }
    return o;
}

static bool sameBits (const std::vector<float>& a, const std::vector<float>& b)
{
    return a.size() == b.size() && std::memcmp (a.data(), b.data(), a.size() * sizeof (float)) == 0;
}

static void testSoloTap()
{
    std::printf ("test: AFL/PFL solo tap leaves the main mix bit-identical and feeds the solo bus\n");
    const auto full = tapGraph (false, 0.5f);
    for (int workers : { 0, 2 })
    {
        for (int swapAt : { -1, 12 }) // serial/parallel, with and without a crossfade block range
        {
            const auto off = runTap (full, workers, 0, 0, swapAt);
            CHECK (! off.soloSeen, "no tap: solo bus is not exposed");
            for (int mode : { 1, 2 })
            {
                const auto on = runTap (full, workers, mode, 5, swapAt);
                char msg[96];
                std::snprintf (msg, sizeof msg, "mode %d workers %d swap %d: main mix is bit-identical with the tap on", mode, workers, swapAt);
                CHECK (sameBits (off.l, on.l) && sameBits (off.r, on.r), msg);
                CHECK (on.soloSeen && on.soloNullWhenOff, "tapped blocks expose the solo bus");
            }
        }
    }
    // AFL == the soloed track's own contribution: equals a graph holding only that track.
    const auto onlyB = runTap (tapGraph (true, 0.5f), 0, 0, 0, -1);
    for (int workers : { 0, 2 })
    {
        const auto afl = runTap (full, workers, 1, 0, -1);
        CHECK (sameBits (afl.sl, onlyB.l) && sameBits (afl.sr, onlyB.r), "AFL tap equals the soloed track's own mix contribution");
        // PFL == the pre-fader signal: equals the same track rendered at unity fader.
        const auto unity = runTap (tapGraph (true, 1.0f), 0, 0, 0, -1);
        const auto pfl = runTap (full, workers, 2, 0, -1);
        CHECK (sameBits (pfl.sl, unity.l) && sameBits (pfl.sr, unity.r), "PFL tap equals the pre-fader (unity fader) signal");
        CHECK (! sameBits (pfl.sl, afl.sl), "PFL differs from AFL when the fader is not at unity");
    }
}

int main()
{
    testSoloTap();
    testSoloBusIntoMonitor();
    testFeedbackGuard();
    testMonitorSection();
    testOffByDefault();
    testPrePostPanMute();
    testStereoSourcesTwoCues();
    testTalkback();
    testLimiter();
    testLatencyAndWarnings();
    testRealTimeSafety();
    if (gFailed == 0) { std::printf ("all monitor mix tests passed\n"); return 0; }
    std::printf ("%d check(s) failed\n", gFailed);
    return 1;
}
