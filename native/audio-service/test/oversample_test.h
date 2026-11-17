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

// Largest non-harmonic component in 0..20 kHz relative to the fundamental (dBc) of a 10 kHz sine at -6 dBFS through a fast
// compressor (peak detector, 0.05 ms attack, 5 ms release, 8:1 from -30 dB): its gain ripples at 20 kHz, and at 1x the
// 30 kHz sideband folds back to 18 kHz.
static double compAliasDbc (int os)
{
    const int N = 16384, k0 = 3413, settle = 8192;
    float p[kParams]; defaultParams (FxType::Compressor, p);
    p[0] = -30; p[1] = 8; p[2] = 0.05f; p[3] = 5; p[4] = 0; p[10] = (float) os;
    Buf b = sineBuf (k0 * kRate / N, 0.5, N + settle);
    runP (FxType::Compressor, p, b, 512);
    std::vector<double> re (b.l.begin() + settle, b.l.end()), im ((size_t) N, 0.0);
    fftInPlace (re, im);
    auto mag = [&] (int k) { return std::hypot (re[(size_t) k], im[(size_t) k]); };
    const int top = (int) (20000.0 * N / kRate);
    double worst = 0;
    for (int k = 1; k <= top; ++k)
        if (std::abs (k - k0) > 1 && std::abs (k - 2 * k0) > 1) worst = std::max (worst, mag (k));
    return 20.0 * std::log10 ((worst + 1e-30) / mag (k0));
}

// Compressor (p10) and limiter (p4) oversampling through the shared cascade.
static void testOversampleDynamics()
{
    std::printf ("oversampled compressor / limiter (ME-4)\n");
    const auto impulseAt = [] (FxType t, const float* p, double amp) {
        Buf imp; imp.l.assign (1024, 0.0f); imp.r.assign (1024, 0.0f); imp.l[10] = imp.r[10] = (float) amp;
        runP (t, p, imp, 64);
        return std::make_pair (peakIndex (imp.l, 0, 1024) - 10, peakIndex (imp.r, 0, 1024) - 10);
    };
    // ---- compressor ----
    for (int f : { 1, 2, 4, 8 })
    {
        float p[kParams]; defaultParams (FxType::Compressor, p);
        p[10] = (float) f;
        const int lat = latencyFor (FxType::Compressor, p, kRate);
        const auto m = impulseAt (FxType::Compressor, p, 0.01); // -40 dBFS: below the knee, unity gain
        std::printf ("  compressor %dx: reported %d, measured %d / %d frames\n", f, lat, m.first, m.second);
        CHECK (lat == oversampleLatency (f), "compressor: reported latency = the cascade's");
        CHECK (m.first == lat && m.second == lat, "compressor: measured impulse latency == reported");
    }
    {
        // 1x (explicit p10 = 1) is the 1.6.10 compressor bit for bit
        const float comps[][6] = { { -18, 3, 10, 120, 6, 0 }, { -30, 8, 0.05f, 30, 0, 6 }, { -40, 100, 1, 5, 12, 12 } };
        bool same = true;
        for (const auto& c : comps)
        {
            float p[kParams]; defaultParams (FxType::Compressor, p);
            for (int j = 0; j < 6; ++j) p[j] = c[j];
            p[10] = 1;
            Buf a = dynBuf (48000), g = a;
            runP (FxType::Compressor, p, a, 480);
            Legacy lg (kRate);
            for (int o = 0; o < 48000; o += 480) lg.comp (p, g.l.data() + o, g.r.data() + o, 480, kRate);
            same = same && hashBuf (a) == hashBuf (g);
        }
        CHECK (same, "compressor 1x = the 1.6.10 golden, bit for bit");
    }
    {
        // offline == RT: peak / RMS, key high-pass, mid only, external key, at 2x / 4x / 8x
        Buf key = noiseBuf (30000);
        bool same = true;
        for (int f : { 2, 4, 8 })
            for (int v = 0; v < 4; ++v)
            {
                float p[kParams]; defaultParams (FxType::Compressor, p);
                p[0] = -24; p[1] = 6; p[2] = 0.5f; p[3] = 60; p[10] = (float) f;
                if (v == 1) { p[8] = 1; p[7] = 120; }
                if (v == 2) p[9] = 1;
                if (v == 3) p[6] = 1;
                const Buf* k = v == 3 ? &key : nullptr;
                Buf ref = dynBuf (30000);
                runP (FxType::Compressor, p, ref, 480, kRate, k);
                for (int block : { 64, 333 })
                {
                    Buf b = dynBuf (30000);
                    runP (FxType::Compressor, p, b, block, kRate, k);
                    same = same && hashBuf (b) == hashBuf (ref);
                }
            }
        CHECK (same, "compressor 2x / 4x / 8x: offline == RT (64 / 333 / 480 frame blocks)");
    }
    {
        // steady state: a 1 kHz sine at -6 dBFS, 4:1 from -18 dB, hard knee -> about -15 dBFS at every factor
        double lv[4]; int idx = 0;
        for (int f : { 1, 2, 4, 8 })
        {
            float p[kParams]; defaultParams (FxType::Compressor, p);
            p[0] = -18; p[1] = 4; p[4] = 0; p[10] = (float) f;
            Buf b = sineBuf (1000.0, 0.5, 48000);
            runP (FxType::Compressor, p, b, 480);
            double pk = 0; for (int i = 24000; i < 48000; ++i) pk = std::max (pk, (double) std::fabs (b.l[(size_t) i]));
            lv[idx++] = 20.0 * std::log10 (pk);
        }
        std::printf ("  compressor steady level: 1x %.2f, 2x %.2f, 4x %.2f, 8x %.2f dBFS\n", lv[0], lv[1], lv[2], lv[3]);
        CHECK (std::fabs (lv[1] - lv[0]) < 0.2 && std::fabs (lv[2] - lv[0]) < 0.2 && std::fabs (lv[3] - lv[0]) < 0.2, "compressor: the same gain reduction at every factor");
        const double a1 = compAliasDbc (1), a2 = compAliasDbc (2), a8 = compAliasDbc (8);
        std::printf ("  compressor aliasing, 10 kHz -6 dBFS, fast 8:1: 1x %.1f, 2x %.1f, 8x %.1f dBc\n", a1, a2, a8);
        CHECK (a8 < a1 - 12.0, "compressor 8x: at least 12 dB less aliasing than 1x");
    }
    // ---- limiter ----
    for (int mode : { 0, 1 })
        for (int f : { 1, 2, 4, 8 })
        {
            float p[kParams]; defaultParams (FxType::Limiter, p);
            p[3] = (float) mode; p[4] = (float) f;
            const int lat = latencyFor (FxType::Limiter, p, kRate);
            const auto m = impulseAt (FxType::Limiter, p, 0.1); // below the ceiling: unity gain
            std::printf ("  limiter %s %dx: reported %d, measured %d / %d frames\n", mode ? "true peak" : "sample peak", f, lat, m.first, m.second);
            CHECK (lat == limiterLook (kRate) + limiterTpDelay (p, kRate) + (f > 1 ? oversampleLatency (f) + 1 : 0), "limiter: reported latency = look-ahead + true-peak filter (+ cascade + ramp frame)");
            CHECK (m.first == lat && m.second == lat, "limiter: measured impulse latency == reported");
        }
    {
        float p[kParams]; defaultParams (FxType::Limiter, p);
        p[4] = 2; p[3] = 1;
        CHECK (latencyFor (FxType::Limiter, p, 44100.0) == 44 + limiterLook (44100.0) + 12 && latencyFor (FxType::Limiter, p, 96000.0) == 44 + limiterLook (96000.0),
               "limiter true peak 2x: +12 frames at 44.1 kHz (4x detector at 88.2 kHz), none at 96 kHz (192 kHz needs none)");
    }
    {
        // 1x (explicit p4 = 1) is the 1.6.10 limiter bit for bit
        float p[kParams]; defaultParams (FxType::Limiter, p);
        p[0] = -3; p[2] = 6; p[4] = 1;
        Buf a = dynBuf (48000), g = a;
        runP (FxType::Limiter, p, a, 480);
        Legacy lg (kRate);
        for (int o = 0; o < 48000; o += 480) lg.limit (p, g.l.data() + o, g.r.data() + o, 480, kRate);
        CHECK (hashBuf (a) == hashBuf (g), "limiter 1x = the 1.6.10 golden, bit for bit");
    }
    {
        // ceiling, ceiling -1, +12 dB input gain, both modes, every factor, three signals:
        //   bursts  +3 dBTP fs/4 bursts with hard onsets (every sample at full scale)
        //   music   the song-journey stress clip (220 Hz + 3.3 kHz + clicks, 16-bit), the content of real masters
        //   noise   full-band white noise with loud transients (dynBuf): energy right up to 24 kHz
        // The sample ceiling holds for every signal (final clip). The true-peak ceiling holds within 0.01 dB on the first two;
        // on full-band noise the cascade's 20..24 kHz transition band and the BS.1770 meter's interpolator differ, so the
        // measured overshoot is printed and bounded (documented in the help), not hidden.
        const int n = 48000;
        Buf bursts; bursts.l.assign ((size_t) n, 0.0f); bursts.r.assign ((size_t) n, 0.0f);
        Buf music = bursts;
        for (int i = 0; i < n; ++i)
        {
            const float isp = (float) (std::sqrt (2.0) * std::sin (1.5707963267948966 * i + 0.7853981633974483));
            bursts.l[(size_t) i] = bursts.r[(size_t) i] = (i / 4000) % 2 == 0 ? isp : 0.0f;
            const double click = i % 24000 < 40 ? 0.5 : 0.0;
            const double v = std::clamp (std::sin (6.283185307179586 * 220.0 * i / kRate) * 0.45 + std::sin (6.283185307179586 * 3300.0 * i / kRate) * 0.3 + click, -1.0, 1.0);
            music.l[(size_t) i] = music.r[(size_t) i] = (float) (std::round (v * 0.95 * 32767.0) / 32768.0);
        }
        const Buf noise = dynBuf (n);
        const Buf* sigs[3] = { &bursts, &music, &noise };
        const char* names[3] = { "bursts", "music", "full-band noise" };
        bool same = true;
        for (int mode : { 0, 1 })
            for (int f : { 2, 4, 8 })
                for (int s = 0; s < 3; ++s)
                {
                    float p[kParams]; defaultParams (FxType::Limiter, p);
                    p[0] = -1; p[2] = 12; p[3] = (float) mode; p[4] = (float) f;
                    Buf b = *sigs[s];
                    runP (FxType::Limiter, p, b, 256);
                    double sp = 0; for (int i = 0; i < n; ++i) sp = std::max ({ sp, (double) std::fabs (b.l[(size_t) i]), (double) std::fabs (b.r[(size_t) i]) });
                    const double spDb = 20.0 * std::log10 (sp), tpDb = truePeakDb (b, 0, kRate);
                    std::printf ("  limiter %s %dx, %s: sample peak %.3f dBFS, true peak %.3f dBTP (ceiling -1)\n", mode ? "true peak" : "sample peak", f, names[s], spDb, tpDb);
                    CHECK (spDb <= -1.0 + 1e-4, "oversampled limiter: sample peak never above the ceiling");
                    // (the bursts' samples sit 3 dB under their true peak: judge "reaches" by the larger of the two)
                    CHECK (std::max (spDb, tpDb) > -1.6, "oversampled limiter: the output reaches the ceiling (not over-limited)");
                    if (mode == 1 && s < 2) CHECK (tpDb <= -1.0 + 0.01, "oversampled true-peak limiter: true peak <= ceiling + 0.01 dB on bursts and music");
                    if (mode == 1 && s == 2) CHECK (tpDb <= -1.0 + 0.2, "oversampled true-peak limiter: full-band noise overshoot below 0.2 dB");
                    if (s == 0 && f >= 4) CHECK (tpDb <= -1.0 + 0.01, "4x / 8x: the oversampled detector also holds the true peak of the bursts in sample-peak mode");
                    for (int block : { 64, 333 })
                    {
                        Buf c = *sigs[s];
                        runP (FxType::Limiter, p, c, block);
                        same = same && hashBuf (c) == hashBuf (b);
                    }
                }
        CHECK (same, "limiter 2x / 4x / 8x, both modes: offline == RT (64 / 256 / 333 frame blocks)");
    }
    {
        // engine: 8x compressor on a track, 8x true-peak limiter on the master: PDC sums and no allocation in render
        Engine e; e.setSampleRate (kRate);
        Controller c (e);
        GraphSpec g; g.master = 0.9f;
        TrackSpec t; t.id = "a"; t.gain = 0.8f;
        Clip s; s.start = 0; s.length = 60000; s.source = Source::Sine; s.freq = 330.0f; s.amp = 0.9f; t.clips.push_back (s);
        g.tracks.push_back (t);
        CHECK (c.setGraph (g).empty(), "setGraph");
        InsertSpec cp; cp.type = (uint8_t) FxType::Compressor; defaultParams (FxType::Compressor, cp.p.data()); cp.p[8] = 1; cp.p[10] = 8;
        InsertSpec lm; lm.type = (uint8_t) FxType::Limiter; defaultParams (FxType::Limiter, lm.p.data()); lm.p[3] = 1; lm.p[4] = 8;
        CHECK (c.setInsert ("a", 0, cp).empty() && c.setInsert ("@master", 0, lm).empty(), "setInsert");
        CHECK (c.chainLatency ("a", kRate) == 53, "8x compressor: 53 frames reported to PDC");
        CHECK (c.chainLatency ("@master", kRate) == 53 + 1 + 72, "8x true-peak limiter: 53 + 1 + 72 frames reported (no extra filter at 384 kHz)");
        CHECK (c.play (0).empty(), "play");
        std::vector<float> l (48000), r (48000);
        gAllocs.store (0);
        for (int fr = 0; fr < 48000; fr += 480)
        {
            gRtGuard = true;
            e.render (l.data() + fr, r.data() + fr, 480);
            gRtGuard = false;
        }
        CHECK (gAllocs.load() == 0, "no allocation in render with an 8x compressor and an 8x true-peak limiter");
    }
}
