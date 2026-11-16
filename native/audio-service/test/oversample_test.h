// Oversampling cascade (src/Oversample.h, ME-4): reported latency == measured latency, transparency, stage C stopband,
// 2x / 4x bit-identical to the pre-8x saturation loop, 8x saturation through the Fx path. Included by dsp_test.cpp after
// testSaturation (uses its Buf / runT / sineBuf / noiseBuf / hashBuf / peakIndex / satAliasDbc / CHECK helpers).
#pragma once

// A copy of the saturation shapers (any deterministic nonlinear function serves for the bit-identical check).
static float osShape (int mode, float xf)
{
    const double x = xf;
    switch (mode)
    {
        case 1: return (float) std::tanh (x);
        case 2: return (float) (x >= 0 ? std::tanh (x) : std::tanh (1.5 * x) / 1.5);
        case 3: return clampf (xf, -1.0f, 1.0f);
        default:
        {
            const double a = std::fabs (x);
            if (a <= 0.5) return xf;
            const double s = 0.5 + 0.5 * std::tanh ((a - 0.5) * 2.0);
            return (float) (x < 0 ? -s : s);
        }
    }
}

// The saturation's 2x / 4x loop as it was before the shared cascade (reference for the bit-identical check).
static float oversampleRefOld (HalfBand2x<kHbA>& hbA, HalfBand2x<kHbB>& hbB, float& hold2x, float x, int os, int mode)
{
    if (os == 1) return osShape (mode, x);
    const HalfBands& hb = halfBands();
    float a[2];
    hbA.up (x, hb.a, a[0], a[1]);
    for (int s = 0; s < 2; ++s)
    {
        if (os == 2) { a[s] = osShape (mode, a[s]); continue; }
        float b0, b1;
        hbB.up (a[s], hb.b, b0, b1);
        const float d = hbB.down (osShape (mode, b0), osShape (mode, b1), hb.b);
        a[s] = hold2x; hold2x = d;
    }
    return hbA.down (a[0], a[1], hb.a);
}

static void testOversample()
{
    std::printf ("oversampling cascade (ME-4)\n");
    CHECK (oversampleLatency (1) == 0 && oversampleLatency (2) == 43 && oversampleLatency (4) == 50 && oversampleLatency (8) == 53,
           "oversampling latency table 0 / 43 / 50 / 53");
    CHECK (oversampleFactorFrom (1) == 1 && oversampleFactorFrom (2) == 2 && oversampleFactorFrom (4) == 4 && oversampleFactorFrom (8) == 8
           && oversampleFactorFrom (5) == 4 && oversampleFactorFrom (0) == 1, "factor mapping 1 / 2 / 4 / 8, others round down");
    const auto ident = [] (float v) { return v; };
    for (int f : { 1, 2, 4, 8 })
    {
        const int lat = oversampleLatency (f);
        // impulse: the peak lands exactly at the reported latency and the response is symmetric around it (linear phase)
        Oversampler o;
        std::vector<float> y (512, 0.0f);
        for (int i = 0; i < 512; ++i) y[(size_t) i] = o.run (i == 100 ? 1.0f : 0.0f, f, ident);
        const int pk = peakIndex (y, 0, 512);
        double asym = 0;
        for (int k = 1; k <= std::min (59, pk); ++k) asym = std::max (asym, std::fabs ((double) y[(size_t) (pk - k)] - y[(size_t) (pk + k)]));
        std::printf ("  %dx: reported %d frames, measured impulse peak %d frames, peak %.6f, asymmetry %.2e\n", f, lat, pk - 100, y[(size_t) pk], asym);
        CHECK (pk - 100 == lat,"cascade: measured latency == reported latency");
        CHECK (asym < 1.0e-6, "cascade: linear phase (symmetric impulse response)");
        // transparency: 1 kHz and 15 kHz at -12 dBFS come out as the input delayed by the latency
        double worst = 0;
        for (double hz : { 1000.0, 15000.0 })
        {
            Buf b = sineBuf (hz, 0.25, 12000);
            Oversampler os;
            for (int i = 0; i < 12000; ++i)
            {
                const float out = os.run (b.l[(size_t) i], f, ident);
                if (i >= 2000) worst = std::max (worst, std::fabs ((double) out - b.l[(size_t) (i - lat)]));
            }
        }
        std::printf ("  %dx: residual vs delayed input %.1f dBFS\n", f, 20.0 * std::log10 (worst + 1e-30));
        CHECK (worst < 1.0e-5, "cascade: transparent within -100 dBFS (1 kHz + 15 kHz)");
    }
    // stage C stopband: |H| over 0.445..0.5 fs8, relative to the passband gain at DC
    {
        const double* e = halfBandC().c;
        const int N = 4 * kHbC + 3, c = (N - 1) / 2;
        auto mag = [&] (double fn) {
            double re = 0.5 * std::cos (6.283185307179586 * fn * c), im = -0.5 * std::sin (6.283185307179586 * fn * c);
            for (int j = 0; j < 2 * kHbC + 2; ++j) { re += e[j] * std::cos (6.283185307179586 * fn * 2 * j); im -= e[j] * std::sin (6.283185307179586 * fn * 2 * j); }
            return std::hypot (re, im);
        };
        double worst = 0, ripple = 0;
        for (int i = 0; i <= 200; ++i) worst = std::max (worst, mag (0.445 + 0.055 * i / 200.0));
        for (int i = 0; i <= 200; ++i) ripple = std::max (ripple, std::fabs (20.0 * std::log10 (mag (0.055 * i / 200.0) / mag (0.0))));
        const double att = 20.0 * std::log10 (worst / mag (0.0) + 1e-30);
        std::printf ("  stage C (K %d): stopband %.1f dB, passband ripple %.2e dB\n", kHbC, att, ripple);
        CHECK (att < -100.0, "stage C: stopband below -100 dB from 0.445 fs8");
        CHECK (ripple < 1.0e-3, "stage C: passband flat within 0.001 dB up to 0.055 fs8");
    }
    // 2x / 4x: bit-identical to the saturation loop before the shared cascade (4 modes, hot noise)
    {
        bool same = true;
        for (int mode = 0; mode < 4; ++mode)
            for (int f : { 1, 2, 4 })
            {
                HalfBand2x<kHbA> ra; HalfBand2x<kHbB> rb; float rh = 0;
                Oversampler o;
                Buf b = noiseBuf (6000);
                const auto shaper = [mode] (float v) { return osShape (mode, v); };
                for (int i = 0; i < 6000; ++i)
                {
                    const float x = b.l[(size_t) i] * 4.0f;
                    const float a = oversampleRefOld (ra, rb, rh, x, f, mode), n = o.run (x, f, shaper);
                    same = same && std::memcmp (&a, &n, sizeof (float)) == 0;
                }
            }
        CHECK (same, "1x / 2x / 4x output bit-identical to the pre-8x saturation loop");
    }
    // saturation 8x through the insert: reported latency, impulse at that latency, offline == RT, aliasing not worse than 4x
    {
        float p[kParams]; defaultParams (FxType::Saturation, p);
        p[1] = 0; p[5] = 8;
        const int lat = latencyFor (FxType::Saturation, p, kRate);
        CHECK (lat == 53, "saturation 8x reports 53 frames to PDC");
        Buf imp; imp.l.assign (512, 0.0f); imp.r.assign (512, 0.0f); imp.l[10] = imp.r[10] = 0.25f;
        runT (FxType::Saturation, p, imp, 64);
        std::printf ("  saturation 8x: reported %d, measured %d frames\n", lat, peakIndex (imp.l, 0, 512) - 10);
        CHECK (peakIndex (imp.l, 0, 512) == 10 + lat && peakIndex (imp.r, 0, 512) == 10 + lat, "saturation 8x: impulse at the reported latency");
        bool same = true;
        for (int mode = 0; mode < 4; ++mode)
        {
            p[0] = (float) mode; p[1] = 18; p[5] = 8;
            Buf ref = noiseBuf (20000);
            runT (FxType::Saturation, p, ref, 480);
            for (int block : { 64, 333 })
            {
                Buf b = noiseBuf (20000);
                runT (FxType::Saturation, p, b, block);
                same = same && hashBuf (b) == hashBuf (ref);
            }
        }
        CHECK (same, "saturation 8x: offline == RT for any block size");
        for (double amp : { -18.0, -6.0 })
        {
            const double a4 = satAliasDbc (4, amp), a8 = satAliasDbc (8, amp);
            std::printf ("  aliasing, 10 kHz at %.0f dBFS +24 dB drive, soft clip: 4x %.1f dBc, 8x %.1f dBc\n", amp, a4, a8);
            CHECK (a8 <= a4 + 0.5, "8x aliasing no worse than 4x");
            if (amp == -6.0) CHECK (a8 < a4 - 6.0, "8x: at least 6 dB less aliasing than 4x on a hot input");
        }
        std::printf ("  aliasing 8x, -6 dBFS: tape %.1f dBc, tube %.1f dBc, hard clip %.1f dBc\n", satAliasDbc (8, -6, 1), satAliasDbc (8, -6, 2), satAliasDbc (8, -6, 3));
    }
}
