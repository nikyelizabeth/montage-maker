// AE-2 adaptive scheduling prototype: parity test + benchmark (src/AdaptiveSched.h). Headless, no JUCE, no device.
// Built only with -DMM_ADAPTIVE_SCHED=ON (off by default; the shipping engine never includes the prototype).
//   mm-adaptive-sched-test.exe              parity + switch tests, exit code 0 = all passed
//   mm-adaptive-sched-test.exe --bench [tracks] [seconds]   paced benchmark, prints numbers (exit 0)
#include "../src/AdaptiveSched.h"
#include "../src/Dsp.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>

using namespace mmas;

static int gFailed = 0;
#define CHECK(cond, msg) do { if (! (cond)) { std::printf ("  FAIL: %s (%s:%d)\n", msg, __FILE__, __LINE__); ++gFailed; } } while (0)

static const double kRate = 48000.0;

// One track: a deterministic source (pure function of the absolute frame) through an insert chain. The same object is
// used for the real-time path (small blocks, audio thread) and the pre-process path (large blocks, worker thread).
struct TrackProc
{
    struct Ins { mmdsp::FxType type; float p[mmdsp::kParams]; mmdsp::Fx fx; mmdsp::Meter meter; };
    int id = 0;
    std::vector<std::unique_ptr<Ins>> chain;

    explicit TrackProc (int i) : id (i)
    {
        const mmdsp::FxType types[] = { mmdsp::FxType::Eq, mmdsp::FxType::Compressor, mmdsp::FxType::Saturation, mmdsp::FxType::Limiter };
        for (auto t : types)
        {
            auto in = std::make_unique<Ins>();
            in->type = t;
            mmdsp::defaultParams (t, in->p);
            chain.push_back (std::move (in));
        }
    }

    static uint32_t hash (uint64_t x)
    {
        x ^= x >> 33; x *= 0xff51afd7ed558ccdULL; x ^= x >> 33; x *= 0xc4ceb9fe1a85ec53ULL; x ^= x >> 33;
        return (uint32_t) x;
    }

    void source (int64_t pos, float* L, float* R, int n) const
    {
        const double w = 6.283185307179586 * (110.0 + 37.0 * id) / kRate;
        for (int i = 0; i < n; ++i)
        {
            const int64_t f = pos + i;
            const float noise = ((float) (hash ((uint64_t) f * 131 + (uint64_t) id) & 0xffff) / 32768.0f - 1.0f) * 0.15f;
            const float s = (float) (0.5 * std::sin (w * (double) f)) + noise;
            L[i] = s; R[i] = s * 0.9f;
        }
    }

    // Any block size gives the same samples as long as blocks are consecutive (the Fx state carries across calls).
    void render (int64_t pos, float* L, float* R, int n)
    {
        source (pos, L, R, n);
        for (auto& in : chain) in->fx.process (in->type, in->p, L, R, n, kRate, nullptr, in->meter);
    }
};

struct Project
{
    int tracks;
    std::vector<std::unique_ptr<TrackProc>> proc;
    explicit Project (int n) : tracks (n) { for (int i = 0; i < n; ++i) proc.push_back (std::make_unique<TrackProc> (i)); }
};

// Audio-thread mix of one callback: tracks listed in `lanes` come from the ring, the rest are rendered here (real time).
// A lane that cannot supply the block is rendered here too ("demotion", its Fx is then out of step: counted by the caller).
struct Mixer
{
    Project& prj;
    std::vector<std::unique_ptr<PreLane>> lane; // one per track or null (real-time track)
    std::vector<float> tl, tr;
    uint64_t demoted = 0;
    bool strict = true; // tests: wait for the ring; bench: real behaviour
    explicit Mixer (Project& p, int maxBlock) : prj (p), lane (p.proc.size()), tl ((size_t) maxBlock), tr ((size_t) maxBlock) {}

    void block (int64_t pos, float* outL, float* outR, int n)
    {
        std::fill (outL, outL + n, 0.0f);
        std::fill (outR, outR + n, 0.0f);
        for (size_t t = 0; t < prj.proc.size(); ++t)
        {
            bool ok = false;
            if (lane[t] != nullptr)
            {
                ok = lane[t]->pull (pos, tl.data(), tr.data(), n);
                // Test-only: an unpaced consumer outruns the worker. In the engine a miss demotes the lane (fresh chain +
                // pre-roll, see switchTest); rendering the lane's own stateful chain here would race with the worker.
                while (! ok && strict) { std::this_thread::yield(); ok = lane[t]->pull (pos, tl.data(), tr.data(), n); }
            }
            if (! ok && lane[t] != nullptr) // a miss is counted as a dropout (silence), the lane's chain is never run on two threads
            {
                ++demoted;
                std::fill (tl.begin(), tl.begin() + n, 0.0f);
                std::fill (tr.begin(), tr.begin() + n, 0.0f);
            }
            else if (! ok) prj.proc[t]->render (pos, tl.data(), tr.data(), n);
            for (int i = 0; i < n; ++i) { outL[i] += tl[(size_t) i]; outR[i] += tr[(size_t) i]; }
        }
    }
};

static void startLanes (Mixer& m, Project& pr, int every, int64_t pos, int preBlock, uint32_t cap)
{
    for (size_t t = 0; t < pr.proc.size(); ++t)
        if (every > 0 && (int) t % every != 0)
        {
            TrackProc* p = pr.proc[t].get();
            m.lane[t] = std::make_unique<PreLane> ([p] (int64_t ps, float* L, float* R, int n) { p->render (ps, L, R, n); }, cap, preBlock);
            m.lane[t]->start (pos);
        }
}

static void waitFilled (Mixer& m, int64_t atLeast)
{
    for (auto& l : m.lane)
        while (l != nullptr && l->rendered() < atLeast) std::this_thread::sleep_for (std::chrono::milliseconds (1));
}

// 1. Sample-identical parity: a real-time-only render equals a render where 3 of 4 tracks are pre-processed.
static void parityTest()
{
    std::printf ("parity: real-time only vs adaptive (blocks 64 / pre 2048)\n");
    const int tracks = 8, frames = 48000 * 2, rt = 64;
    Project a (tracks), b (tracks);
    Mixer ma (a, rt), mb (b, rt);
    startLanes (mb, b, 4, 0, 2048, 16384);
    waitFilled (mb, 16384);

    std::vector<float> aL ((size_t) frames), aR ((size_t) frames), bL ((size_t) frames), bR ((size_t) frames);
    for (int f = 0; f < frames; f += rt) { ma.block (f, aL.data() + f, aR.data() + f, rt); mb.block (f, bL.data() + f, bR.data() + f, rt); }
    const bool same = std::memcmp (aL.data(), bL.data(), sizeof (float) * (size_t) frames) == 0
                   && std::memcmp (aR.data(), bR.data(), sizeof (float) * (size_t) frames) == 0;
    std::printf ("  frames %d, tracks %d (lanes %d), demoted pulls %llu\n", frames, tracks, tracks - (tracks + 3) / 4,
                 (unsigned long long) mb.demoted);
    CHECK (same, "adaptive output is bit-identical to real-time-only");
    CHECK (mb.demoted == 0, "no demotion with a primed ring");
    CHECK (std::fabs (aL[(size_t) frames - 100]) > 1e-4f, "fixture is not silent");
}

// 2. A different pre block size never changes the samples (block-size invariance of the chain).
static void blockInvarianceTest()
{
    std::printf ("block invariance: pre blocks 256 / 1024 / 4096 vs 64\n");
    const int frames = 48000, rt = 64;
    std::vector<float> ref ((size_t) frames), rr ((size_t) frames), o ((size_t) frames), orr ((size_t) frames);
    { Project p (3); Mixer m (p, rt); for (int f = 0; f < frames; f += rt) m.block (f, ref.data() + f, rr.data() + f, rt); }
    for (int pre : { 256, 1024, 4096 })
    {
        Project p (3); Mixer m (p, rt);
        startLanes (m, p, 1000, 0, pre, (uint32_t) pre * 8); // every = 1000: tracks 1 and 2 are lanes
        waitFilled (m, pre * 8);
        for (int f = 0; f < frames; f += rt) m.block (f, o.data() + f, orr.data() + f, rt);
        long first = -1; double md = 0;
        for (int i = 0; i < frames; ++i) if (ref[(size_t) i] != o[(size_t) i]) { if (first < 0) first = i; md = std::max (md, (double) std::fabs (ref[(size_t) i] - o[(size_t) i])); }
        std::printf ("  pre %d: first differing frame %ld, max diff %.3g, demoted %llu\n", pre, first, md, (unsigned long long) m.demoted);
        CHECK (first < 0, "pre block size does not change the output");
    }
}

// 3. Underrun: when the ring is empty the audio thread does not wait and the caller renders the track itself.
static void underrunTest()
{
    std::printf ("underrun: a stalled worker never blocks the audio thread\n");
    Project p (1);
    std::atomic<bool> release { false };
    PreLane lane ([&] (int64_t, float* L, float* R, int n) {
        while (! release.load()) std::this_thread::sleep_for (std::chrono::milliseconds (1)); // simulated stall
        std::memset (L, 0, sizeof (float) * (size_t) n); std::memset (R, 0, sizeof (float) * (size_t) n);
    }, 4096, 1024);
    lane.start (0);
    std::vector<float> l (64), r (64);
    const auto t0 = std::chrono::steady_clock::now();
    const bool ok = lane.pull (0, l.data(), r.data(), 64);
    const double us = std::chrono::duration<double, std::micro> (std::chrono::steady_clock::now() - t0).count();
    release = true;
    lane.stop();
    CHECK (! ok, "pull reports not ready");
    CHECK (us < 1000.0, "pull returned immediately");
    CHECK (lane.stats.underruns.load() == 1, "underrun counted");
    std::printf ("  empty-ring pull took %.1f us\n", us);
}

// 4. Arm = switch a lane to real time: a fresh chain on the new owner, pre-rolled off the audio thread, then swapped at a block
// boundary. Reports the switch latency and the deviation from the uninterrupted reference.
static void switchTest()
{
    std::printf ("switch: lane -> real time with a pre-rolled fresh chain\n");
    const int rt = 64, total = 48000 * 2, at = 48000;
    for (int roll : { 1024, 4096, 16384 })
    {
        Project ref (1);
        std::vector<float> rl ((size_t) total), rr ((size_t) total);
        for (int f = 0; f < total; f += rt) ref.proc[0]->render (f, rl.data() + f, rr.data() + f, rt);

        TrackProc fresh (0);
        const auto t0 = std::chrono::steady_clock::now();
        std::vector<float> sl (4096), sr (4096);
        for (int64_t f = at - roll; f < at; f += rt) fresh.render (f, sl.data(), sr.data(), rt); // warm-up, output discarded
        const double ms = std::chrono::duration<double, std::milli> (std::chrono::steady_clock::now() - t0).count();
        double maxDiff = 0; int64_t lastBad = -1;
        std::vector<float> l (rt), r (rt);
        for (int f = at; f < total; f += rt)
        {
            fresh.render (f, l.data(), r.data(), rt);
            for (int i = 0; i < rt; ++i)
            {
                const double d = std::fabs ((double) l[(size_t) i] - (double) rl[(size_t) (f + i)]);
                maxDiff = std::max (maxDiff, d);
                if (d > 1e-6) lastBad = f + i - at;
            }
        }
        std::printf ("  pre-roll %5d frames (%.0f ms audio): prepare %.2f ms, max |diff| %.3g, last frame >1e-6 after switch: %lld\n",
                     roll, 1000.0 * roll / kRate, ms, maxDiff, (long long) lastBad);
        if (roll == 16384) CHECK (maxDiff < 1e-3, "a long pre-roll converges to the reference");
    }
}

struct Pct { double p50, p99, mx; uint64_t missed; };
static Pct runPaced (int tracks, int every, double seconds, int preBlock)
{
    const int rt = 64;
    Project p (tracks);
    Mixer m (p, rt);
    m.strict = false;
    if (every > 0) { startLanes (m, p, every, 0, preBlock, (uint32_t) preBlock * 8); waitFilled (m, preBlock * 8); }
    std::vector<float> l ((size_t) rt), r ((size_t) rt), us;
    const double budget = 1.0e6 * rt / kRate;
    const int cbs = (int) (seconds * kRate / rt);
    us.reserve ((size_t) cbs);
    uint64_t missed = 0;
    auto next = std::chrono::steady_clock::now();
    for (int c = 0; c < cbs; ++c)
    {
        next += std::chrono::nanoseconds ((long long) (budget * 1000.0));
        const auto t0 = std::chrono::steady_clock::now();
        m.block ((int64_t) c * rt, l.data(), r.data(), rt);
        const double d = std::chrono::duration<double, std::micro> (std::chrono::steady_clock::now() - t0).count();
        us.push_back (d);
        if (d > budget) ++missed;
        while (std::chrono::steady_clock::now() < next) { } // pace to the device callback rate
    }
    std::sort (us.begin(), us.end());
    return { us[us.size() / 2], us[(size_t) ((double) us.size() * 0.99)], us.back(), missed + m.demoted };
}

static void bench (int tracks, double seconds)
{
    const double budget = 1.0e6 * 64 / kRate;
    std::printf ("bench: %d tracks x 4 inserts (EQ, comp, sat, limiter), 64-frame callbacks (budget %.0f us), %.1f s each\n", tracks, budget, seconds);
    const struct { const char* name; int every; } cfg[] = { { "real-time only", 0 }, { "adaptive: 3 of 4 tracks pre-processed (2048)", 4 }, { "adaptive: all but track 0 pre-processed", 1000 } };
    for (auto& c : cfg)
    {
        const Pct r = runPaced (tracks, c.every, seconds, 2048);
        std::printf ("  %-48s p50 %7.1f us  p99 %7.1f us  max %8.1f us  p99 headroom %5.1f%%  deadline misses/demotions %llu\n",
                     c.name, r.p50, r.p99, r.mx, 100.0 * (1.0 - r.p99 / budget), (unsigned long long) r.missed);
    }
}

int main (int argc, char** argv)
{
    if (argc > 1 && std::strcmp (argv[1], "--bench") == 0)
    {
        bench (argc > 2 ? std::atoi (argv[2]) : 48, argc > 3 ? std::atof (argv[3]) : 3.0);
        return 0;
    }
    parityTest();
    blockInvarianceTest();
    underrunTest();
    switchTest();
    std::printf (gFailed == 0 ? "ALL PASSED\n" : "%d FAILED\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}
