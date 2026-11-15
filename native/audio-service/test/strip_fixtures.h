// Channel strip core fixtures (parametric EQ, compressor, gate/expander; stereo and mid/side; external key ducking).
// Included by dsp_test.cpp after its helpers (Buf, sineBuf, peakDb, rmsDb, rbjPeakDb, peqOff, CHECK, kRate).
// Every measured value goes into one error table ("STRIP |" lines: fixture, measured, expected, |error|, tolerance), which
// the task report quotes; a row outside its tolerance is a failed check.
#pragma once

#include <memory>
#include <string>

namespace stripfx
{
struct Row { std::string name; double got, want, tol; };
static std::vector<Row> rows;

static void row (const std::string& name, double got, double want, double tol)
{
    rows.push_back ({ name, got, want, tol });
    CHECK_NEAR (got, want, tol, name.c_str());
}

// Two different signals for mid and side: mid = ampM sin(fM), side = ampS sin(fS); L = mid + side, R = mid - side.
static Buf msBuf (double fM, double ampM, double fS, double ampS, int n)
{
    Buf b; b.l.resize ((size_t) n); b.r.resize ((size_t) n);
    for (int i = 0; i < n; ++i)
    {
        const double m = ampM * std::sin (6.283185307179586 * fM * i / kRate), s = ampS * std::sin (6.283185307179586 * fS * i / kRate);
        b.l[(size_t) i] = (float) (m + s); b.r[(size_t) i] = (float) (m - s);
    }
    return b;
}
static std::vector<float> midOf (const Buf& b) { std::vector<float> v (b.l.size()); for (size_t i = 0; i < v.size(); ++i) v[i] = 0.5f * (b.l[i] + b.r[i]); return v; }
static std::vector<float> sideOf (const Buf& b) { std::vector<float> v (b.l.size()); for (size_t i = 0; i < v.size(); ++i) v[i] = 0.5f * (b.l[i] - b.r[i]); return v; }

// One processor over the buffer in blocks (default params, then `set`), with an optional external key buffer.
static void runFx (FxType t, const std::vector<std::pair<int, float>>& set, Buf& b, int block = 512, const Buf* key = nullptr)
{
    auto fx = std::make_unique<Fx>();
    Meter m;
    float p[kParams];
    defaultParams (t, p);
    for (auto& [i, v] : set) p[i] = v;
    const int n = (int) b.l.size();
    for (int o = 0; o < n; o += block)
    {
        const int k = std::min (block, n - o);
        fx->process (t, p, b.l.data() + o, b.r.data() + o, k, kRate, nullptr, m,
                     key != nullptr ? key->l.data() + o : nullptr, key != nullptr ? key->r.data() + o : nullptr);
    }
}

static double maxDiff (const std::vector<float>& a, const std::vector<float>& b, int from, int to, int shift = 0)
{
    double d = 0;
    for (int i = from; i < to; ++i) d = std::max (d, (double) std::fabs (a[(size_t) i] - b[(size_t) (i - shift)]));
    return d;
}
static double gainAt (const std::vector<float>& out, const std::vector<float>& in) { return rmsDb (out, 24000, 48000) - rmsDb (in, 24000, 48000); }

static constexpr int kCompMs = 9, kGateMs = 10, kPeqMs = 29;

static void testEq()
{
    // bell +6 dB at 1 kHz, Q 1 on band 3 (p8..11), everything else off: the RBJ cookbook magnitude
    const auto bell = peqOff ({ { 8, 1 }, { 9, 1000 }, { 10, 6 }, { 11, 1 } });
    for (double f : { 250.0, 707.0, 1000.0, 2000.0, 8000.0 })
    {
        Buf b = sineBuf (f, 0.1, 48000); const Buf in = b;
        runFx (FxType::ParametricEq, bell, b);
        row ("EQ stereo bell +6 dB 1 kHz Q1, gain at " + std::to_string ((int) f) + " Hz (dB)", gainAt (b.l, in.l), rbjPeakDb (1000, 6, 1, f, kRate), 0.05);
    }
    // mid only: the mid gets the bell, the side is untouched; side only: the reverse
    auto mid = bell; mid.push_back ({ kPeqMs, 1 });
    auto side = bell; side.push_back ({ kPeqMs, 2 });
    {
        Buf b = msBuf (1000, 0.1, 1000, 0.05, 48000); const Buf in = b;
        runFx (FxType::ParametricEq, mid, b);
        row ("EQ mid only: mid gain at 1 kHz (dB)", gainAt (midOf (b), midOf (in)), 6.0, 0.05);
        row ("EQ mid only: side unchanged, max |error|", maxDiff (sideOf (b), sideOf (in), 0, 48000), 0.0, 1.0e-6);
    }
    {
        Buf b = msBuf (1000, 0.1, 1000, 0.05, 48000); const Buf in = b;
        runFx (FxType::ParametricEq, side, b);
        row ("EQ side only: side gain at 1 kHz (dB)", gainAt (sideOf (b), sideOf (in)), 6.0, 0.05);
        row ("EQ side only: mid unchanged, max |error|", maxDiff (midOf (b), midOf (in), 0, 48000), 0.0, 1.0e-6);
    }
    // high-pass 24 dB/oct at 200 Hz on the side only: a mono 60 Hz bass stays, its side part goes
    {
        auto hp = peqOff ({ { 24, 24 }, { 25, 200 }, { kPeqMs, 2 } });
        Buf b = msBuf (60, 0.2, 60, 0.1, 48000); const Buf in = b;
        runFx (FxType::ParametricEq, hp, b);
        row ("EQ side only HP 24 dB/oct 200 Hz: side at 60 Hz (dB)", gainAt (sideOf (b), sideOf (in)), -41.9, 1.0);
        row ("EQ side only HP: mid 60 Hz unchanged, max |error|", maxDiff (midOf (b), midOf (in), 0, 48000), 0.0, 1.0e-6);
    }
    // mid/side output does not depend on the block size (offline render = real time)
    {
        Buf a = msBuf (300, 0.2, 3000, 0.1, 24000), c = a;
        runFx (FxType::ParametricEq, mid, a, 512);
        runFx (FxType::ParametricEq, mid, c, 37);
        row ("EQ mid only: block 512 vs 37, max |difference|", maxDiff (a.l, c.l, 0, 24000) + maxDiff (a.r, c.r, 0, 24000), 0.0, 0.0);
    }
}

static void testComp()
{
    // threshold -20, ratio 4, hard knee, attack 0.05 ms, release 800 ms: steady peak -8 dBFS -> -17 dBFS
    const std::vector<std::pair<int, float>> c = { { 0, -20 }, { 1, 4 }, { 2, 0.05f }, { 3, 800 }, { 4, 0 }, { 5, 0 } };
    for (double in : { -30.0, -20.0, -12.0, -8.0, -4.0 })
    {
        Buf b = sineBuf (500, std::pow (10.0, in / 20), 48000);
        runFx (FxType::Compressor, c, b);
        const double want = in <= -20 ? in : -20 + (in + 20) / 4;
        row ("Comp stereo 4:1 at -20 dB, in " + std::to_string ((int) in) + " dBFS peak -> out (dBFS)", peakDb (b.l, 24000, 48000), want, 0.5);
    }
    // mid only: a -8 dBFS mid is compressed to -17, a -30 dBFS side passes untouched
    {
        auto m = c; m.push_back ({ kCompMs, 1 });
        Buf b = msBuf (500, std::pow (10.0, -8.0 / 20), 2000, std::pow (10.0, -30.0 / 20), 48000); const Buf in = b;
        runFx (FxType::Compressor, m, b);
        row ("Comp mid only: mid -8 dBFS -> (dBFS)", peakDb (midOf (b), 24000, 48000), -17.0, 0.5);
        row ("Comp mid only: side unchanged, max |error|", maxDiff (sideOf (b), sideOf (in), 0, 48000), 0.0, 1.0e-6);
    }
    // side only: its detector hears only the side (-30 dBFS, below threshold), so the loud mid causes no reduction at all
    {
        auto s = c; s.push_back ({ kCompMs, 2 });
        Buf b = msBuf (500, std::pow (10.0, -8.0 / 20), 2000, std::pow (10.0, -30.0 / 20), 48000); const Buf in = b;
        runFx (FxType::Compressor, s, b);
        row ("Comp side only: quiet side not reduced by a loud mid (dB)", gainAt (sideOf (b), sideOf (in)), 0.0, 0.01);
        row ("Comp side only: mid unchanged, max |error|", maxDiff (midOf (b), midOf (in), 0, 48000), 0.0, 1.0e-6);
    }
}

static void testGate()
{
    // gate: threshold -50, ratio 20, range -80, release 10 ms (a one-pole release needs ~9 time constants to fall 80 dB, so
    // the steady state must be reached inside the 0.5 s settle); expander: ratio 2 (1 dB down per dB below the threshold)
    const std::vector<std::pair<int, float>> g = { { 0, -50 }, { 1, 20 }, { 3, 10 }, { 5, -80 } };
    {
        Buf b = sineBuf (500, std::pow (10.0, -60.0 / 20), 48000); const Buf in = b;
        runFx (FxType::Gate, g, b);
        row ("Gate stereo: -60 dBFS below -50 threshold, range -80 (dB)", gainAt (b.l, in.l), -80.0, 0.5);
    }
    {
        Buf b = sineBuf (500, std::pow (10.0, -40.0 / 20), 48000); const Buf in = b;
        runFx (FxType::Gate, g, b);
        row ("Gate stereo: -40 dBFS above threshold passes (dB)", gainAt (b.l, in.l), 0.0, 0.01);
    }
    for (double in : { -55.0, -60.0, -70.0 })
    {
        auto e = g; e[1].second = 2;
        Buf b = sineBuf (500, std::pow (10.0, in / 20), 48000); const Buf x = b;
        runFx (FxType::Gate, e, b);
        // the detector follows the sine's peak (5 ms release), so the level it compares is the peak level `in`
        row ("Expander 1:2 at -50 dB, in " + std::to_string ((int) in) + " dBFS peak (gain dB)", gainAt (b.l, x.l), in + 50, 0.5);
    }
    // side only: a quiet side (-60) is gated while a loud mid (-10) passes untouched
    {
        auto s = g; s.push_back ({ kGateMs, 2 });
        Buf b = msBuf (500, std::pow (10.0, -10.0 / 20), 2000, std::pow (10.0, -60.0 / 20), 48000); const Buf in = b;
        runFx (FxType::Gate, s, b);
        row ("Gate side only: quiet side gated by range (dB)", gainAt (sideOf (b), sideOf (in)), -80.0, 0.5);
        row ("Gate side only: mid unchanged, max |error|", maxDiff (midOf (b), midOf (in), 0, 48000), 0.0, 1.0e-6);
    }
    // look-ahead 5 ms in mid only: the side passes unprocessed but delayed by the same 240 frames, so mid and side stay aligned
    {
        auto la = g; la.push_back ({ 8, 5 }); la.push_back ({ kGateMs, 1 });
        Buf b = msBuf (500, std::pow (10.0, -10.0 / 20), 2000, std::pow (10.0, -30.0 / 20), 48000); const Buf in = b;
        runFx (FxType::Gate, la, b);
        row ("Gate mid only, look-ahead 5 ms: side delayed by exactly 240 frames, max |error|", maxDiff (sideOf (b), sideOf (in), 240, 48000, 240), 0.0, 1.0e-6);
    }
}

static void testDucking()
{
    // sidechain ducking: a -12 dBFS music bed, an external key (voice stand-in, -6 dBFS 200 Hz) from 0.5 s to 1.0 s.
    // Compressor threshold -30, ratio 10, attack 1 ms, release 50 ms, hard knee, key source external, RMS detector.
    const std::vector<std::pair<int, float>> d = { { 0, -30 }, { 1, 10 }, { 2, 1 }, { 3, 50 }, { 4, 0 }, { 6, 1 }, { 8, 1 } };
    const int n = 72000;
    Buf key; key.l.assign ((size_t) n, 0.0f); key.r.assign ((size_t) n, 0.0f);
    for (int i = 24000; i < 48000; ++i) key.l[(size_t) i] = key.r[(size_t) i] = (float) (0.5 * std::sin (6.283185307179586 * 200 * i / kRate));
    Buf b = sineBuf (1000, std::pow (10.0, -12.0 / 20), n); const Buf in = b;
    runFx (FxType::Compressor, d, b, 512, &key);
    // key at -6 dBFS peak = -9.03 dBFS RMS: 20.97 dB over -30 -> reduction 20.97 * (1 - 1/10) = 18.87 dB
    const double duck = -(-6.0 - 10.0 * std::log10 (2.0) + 30.0) * 0.9;
    row ("Ducking: music while the key plays (gain dB)", rmsDb (b.l, 30000, 46000) - rmsDb (in.l, 30000, 46000), duck, 0.5);
    row ("Ducking: music before the key (gain dB)", rmsDb (b.l, 4000, 23000) - rmsDb (in.l, 4000, 23000), 0.0, 0.01);
    row ("Ducking: music recovered 0.4 s after the key (gain dB)", rmsDb (b.l, 67200, 72000) - rmsDb (in.l, 67200, 72000), 0.0, 0.05);
    // the same key ducks only the side in side-only mode; the mid of the bed is untouched
    auto s = d; s.push_back ({ kCompMs, 2 });
    Buf w = msBuf (1000, std::pow (10.0, -12.0 / 20), 3000, std::pow (10.0, -18.0 / 20), n); const Buf wi = w;
    runFx (FxType::Compressor, s, w, 512, &key);
    row ("Ducking side only: side ducked while the key plays (gain dB)", rmsDb (sideOf (w), 30000, 46000) - rmsDb (sideOf (wi), 30000, 46000), duck, 0.5);
    row ("Ducking side only: mid unchanged, max |error|", maxDiff (midOf (w), midOf (wi), 0, n), 0.0, 1.0e-6);
}

static void testNoAlloc()
{
    // mid/side paths allocate nothing on the audio thread
    auto fx = std::make_unique<Fx>();
    Meter m;
    float p[kParams];
    Buf b = msBuf (300, 0.3, 3000, 0.1, 4096);
    const long before = gAllocs.load();
    for (FxType t : { FxType::ParametricEq, FxType::Compressor, FxType::Gate })
    {
        defaultParams (t, p);
        p[stereoModeIndex (t)] = 2;
        gRtGuard = true;
        fx->process (t, p, b.l.data(), b.r.data(), 4096, kRate, nullptr, m);
        gRtGuard = false;
    }
    row ("Mid/side EQ + comp + gate: allocations on the audio thread", (double) (gAllocs.load() - before), 0.0, 0.0);
}
} // namespace stripfx

static void testStripCore()
{
    std::printf ("strip core (EQ / comp / gate, stereo + mid/side, ducking)\n");
    stripfx::rows.clear();
    stripfx::testEq();
    stripfx::testComp();
    stripfx::testGate();
    stripfx::testDucking();
    stripfx::testNoAlloc();
    for (const auto& r : stripfx::rows)
        std::printf ("STRIP | %-86s | %10.5f | %10.5f | %.2e | %.2e | %s\n", r.name.c_str(), r.got, r.want, std::fabs (r.got - r.want), r.tol,
                     std::fabs (r.got - r.want) <= r.tol ? "ok" : "FAIL");
}
