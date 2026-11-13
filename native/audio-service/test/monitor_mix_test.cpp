// Headless tests for input monitoring, cue mixes and talkback (src/MonitorMix.h, MX-2). No JUCE, no device.
//   mm-monitor-mix-test.exe   runs every test, exit code 0 = all passed
#include "../src/MonitorMix.h"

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
static bool near (float a, float b, float e = 1e-5f) { return std::abs (a - b) <= e; }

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
    CHECK (near (r.mainL[5], 0.5f) && near (r.mainR[5], 0.5f), "Auto + armed: mono is centred on main (L = R = x)");
    CHECK (near (r.outBuf[2][5], 0.5f) && near (r.outBuf[3][5], 0.5f), "cue send reaches the cue pair");
    r.m.setSourceArmed (0, false);
    r.m.setSourceMode (0, Mode::Manual);
    r.run();
    CHECK (near (r.mainL[0], 0.5f), "Manual monitors without arm");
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
    CHECK (near (r.outBuf[2][0], 0.5f * 0.5f * 0.8f), "post-fader send follows the fader");
    r.m.setSend (1, 0, 0.8f, false, false, true, 0);
    r.run();
    CHECK (near (r.outBuf[2][0], 0.5f * 0.8f), "pre-fader send ignores the fader");
    r.m.setSend (1, 0, 1.0f, false, false, false, 1.0f);
    r.run();
    CHECK (near (r.outBuf[2][0], 0.0f) && near (r.outBuf[3][0], 0.5f), "send pan hard right: left silent");
    r.m.setSourcePan (0, -1.0f);
    r.m.setSend (1, 0, 1.0f, false, false, true, 1.0f);
    r.run();
    CHECK (near (r.outBuf[2][0], 0.5f) && near (r.outBuf[3][0], 0.0f), "follow main pan: hard left");
    r.m.setSend (1, 0, 1.0f, false, true, true, 0);
    r.run();
    CHECK (near (r.outBuf[2][0], 0.0f) && near (r.outBuf[3][0], 0.0f), "send mute");
    r.m.setSend (1, 0, 1.0f, false, false, true, 0);
    r.m.setCueMute (1, true);
    r.run();
    CHECK (near (r.outBuf[2][0], 0.0f), "cue mute");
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
    CHECK (near (r.outBuf[0][1], 0.5f) && near (r.outBuf[1][1], 0.25f), "cue 0: L/R from the pair");
    CHECK (near (r.outBuf[2][1], 0.5f * 0.5f * 0.5f) && near (r.outBuf[3][1], 0.25f * 0.5f * 0.5f), "cue 1: own send and level");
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
    CHECK (near (r.outBuf[2][0], 0.0f), "no talkback before the button");
    r.m.talkbackButton (true);
    r.run (4);
    CHECK (r.m.talkbackActive() && near (r.outBuf[2][3], 0.1f) && near (r.outBuf[3][3], 0.1f), "momentary: mic reaches cue 0 while held");
    CHECK (r.mainL[N - 1] < 0.5f * 0.11f, "main dimmed to -20 dB while talking");
    r.m.talkbackButton (false);
    r.run (4);
    CHECK (! r.m.talkbackActive() && near (r.outBuf[2][3], 0.0f), "released: mic gone");
    CHECK (near (r.mainL[N - 1], 0.5f), "main back to full level");
    r.m.setTalkback (2, 1.0f, true, false, -20.0f, 0x1);
    r.m.talkbackButton (true); r.m.talkbackButton (false);
    r.run();
    CHECK (r.m.talkbackActive() && near (r.outBuf[2][0], 0.1f), "latch: stays on after release");
    CHECK (near (r.mainL[0], 0.5f), "auto-dim off: main untouched");
    r.m.talkbackButton (true);
    r.run();
    CHECK (! r.m.talkbackActive(), "latch: second press turns it off");
    // talkback only to selected cues, and not through a muted one
    r.m.setCueOutputs (1, 0, 1);
    r.m.setTalkback (2, 1.0f, true, false, -20.0f, 0x1);
    r.m.talkbackButton (true);
    r.run();
    CHECK (near (r.outBuf[0][0], 0.0f), "unselected cue gets no talkback");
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
    CHECK (near (r.outBuf[2][0], 2.0f), "limiter off by default");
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
    CHECK (near ((float) l.inputMs, 2.0f) && near ((float) l.outputMs, 3.0f) && near ((float) l.extraMs, 1.0f) && near ((float) l.totalMs, 6.0f), "6 ms total at 48 kHz");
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
    CHECK (near (r.mainL[N - 1], 0.5f) && near (r.mainR[N - 1], 0.1f), "default section is transparent");
    r.m.setMonitorSection (dbToGain (-20.0f), false);
    r.run (4);
    CHECK (near (r.mainL[N - 1], 0.05f, 1e-4f) && near (r.mainR[N - 1], 0.01f, 1e-4f), "dim -20 dB scales the main bus");
    CHECK (near (r.outBuf[2][N - 1], 0.5f), "cue is not affected by the monitor section");
    r.m.setMonitorSection (1.0f, true);
    r.run (4);
    CHECK (near (r.mainL[N - 1], 0.3f) && near (r.mainR[N - 1], 0.3f), "mono check folds to (L+R)/2");
    r.m.setMonitorSection (0.0f, false);
    r.run (4);
    CHECK (near (r.mainL[N - 1], 0.0f) && near (r.mainR[N - 1], 0.0f), "mute silences the main bus");
    r.m.setMonitorSection (1.0f, false);
    r.run (1);
    CHECK (r.mainL[0] < r.mainL[N - 1], "unmute ramps, no step");
}

int main()
{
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
