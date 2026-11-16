// Multiband compressor (type 16, Multiband.h) fixtures for dsp_test.cpp (included after its helpers). Each check prints the
// measured value next to its tolerance, so the run log is the tolerances table of the report.

static void mbSet (float* p, int bands, float ratio)
{
    defaultParams (FxType::Multiband, p);
    p[0] = (float) bands;
    for (int b = 0; b < kMbMaxBands; ++b) p[kMbBandBase + kMbParamsPerBand * b + 1] = ratio;
}
static void mbRun (const float* p, Buf& b, int block, float* grOut = nullptr)
{
    Fx fx; Meter m;
    const int n = (int) b.l.size();
    float worst = 0;
    for (int o = 0; o < n; o += block)
    {
        fx.process (FxType::Multiband, p, b.l.data() + o, b.r.data() + o, std::min (block, n - o), kRate, nullptr, m);
        worst = std::min (worst, m.grDb.load());
    }
    if (grOut != nullptr) *grOut = worst;
}
static double mbGainDb (const float* p, double f, double amp = 0.1)
{
    Buf b = sineBuf (f, amp, 48000);
    mbRun (p, b, 512);
    return rmsDb (b.l, 24000, 48000) - rmsDb (sineBuf (f, amp, 48000).l, 24000, 48000);
}

static void testMultiband()
{
    std::printf ("multiband compressor\n");
    float p[kParams];
    // (a) latency = look-ahead only
    mbSet (p, 3, 2);
    CHECK (latencyFor (FxType::Multiband, kRate) == 0, "(a) multiband default reports no latency");
    p[kMbLookParam] = 5;
    std::printf ("  look-ahead 5 ms at 48 kHz: latency %d frames (mbLook %d)\n", latencyFor (FxType::Multiband, p, kRate), mbLook (p, kRate));
    CHECK (latencyFor (FxType::Multiband, p, kRate) == 240 && mbLook (p, kRate) == 240, "(a) look-ahead 5 ms = 240 frames at 48 kHz");
    p[kMbLookParam] = 10;
    CHECK (latencyFor (FxType::Multiband, p, 192000.0) == kMaxLat, "(a) look-ahead capped at kMaxLat (10 ms at 192 kHz)");

    // (b) every band at ratio 1, gain 0: the crossover sums flat (tolerance 0.05 dB) for 3, 4 and 5 bands
    for (int bands = 3; bands <= 5; ++bands)
    {
        mbSet (p, bands, 1);
        double worst = 0;
        for (double f : { 30.0, 100.0, 150.0, 400.0, 1500.0, 3000.0, 6000.0, 9000.0, 12000.0, 18000.0 })
            worst = std::max (worst, std::fabs (mbGainDb (p, f)));
        std::printf ("  flat sum, %d bands, 30 Hz..18 kHz: worst %.4f dB (tolerance 0.05)\n", bands, worst);
        CHECK (worst < 0.05, "(b) crossover bands sum flat");
    }

    // (c) only the low band compresses: 60 Hz at -6 dBFS loses 12..26 dB (static curve -25.5 dB at 4:1, -40 dB threshold;
    //     the peak detector rides each cycle), a 5 kHz tone in the same signal stays within 0.1 dB
    {
        mbSet (p, 3, 1);
        p[kMbBandBase + 0] = -40; p[kMbBandBase + 1] = 4;
        Buf b; b.l.resize (48000); b.r.resize (48000);
        for (int i = 0; i < 48000; ++i)
            b.l[(size_t) i] = b.r[(size_t) i] = (float) (0.5 * std::sin (6.283185307179586 * 60.0 * i / kRate) + 0.1 * std::sin (6.283185307179586 * 5000.0 * i / kRate));
        const Buf in = b;
        float gr = 0;
        mbRun (p, b, 512, &gr);
        const double lo = toneDb (b.l, 60.0, 24000, 48000) - toneDb (in.l, 60.0, 24000, 48000);
        const double hi = toneDb (b.l, 5000.0, 24000, 48000) - toneDb (in.l, 5000.0, 24000, 48000);
        std::printf ("  low band 4:1 at -40 dB: 60 Hz %.2f dB (12..26), 5 kHz %.4f dB (tolerance 0.1), meter %.1f dB\n", lo, hi, gr);
        CHECK (lo < -12.0 && lo > -26.0, "(c) low band compressed");
        CHECK (std::fabs (hi) < 0.1, "(c) high band untouched");
        CHECK (gr < -12.0, "(c) gain reduction meter shows the low band");
    }

    // (d) band gain and output gain (ratio 1): +6 dB on the high band, -6 dB on the mid band, output -3 dB. Crossovers at
    //     100 Hz / 4 kHz so each tone sits more than 1.5 octaves from both (LR4 skirts: a tone 1.6 octaves from a crossover
    //     still gets ~0.4 dB of its neighbour band)
    {
        mbSet (p, 3, 1);
        p[1] = 100; p[2] = 4000;
        p[kMbBandBase + 5 * 2 + 4] = 6; p[kMbBandBase + 5 * 1 + 4] = -6;
        const double h = mbGainDb (p, 15000.0), m = mbGainDb (p, 632.0), l = mbGainDb (p, 30.0);
        std::printf ("  band gain: 15 kHz %.3f dB (+6 +-0.1), 632 Hz %.3f dB (-6 +-0.1), 30 Hz %.3f dB (0 +-0.1)\n", h, m, l);
        CHECK (std::fabs (h - 6) < 0.1 && std::fabs (m + 6) < 0.1 && std::fabs (l) < 0.1, "(d) per-band gain");
        mbSet (p, 3, 1);
        p[kMbOutParam] = -3;
        const double o = mbGainDb (p, 1000.0);
        std::printf ("  output -3 dB: %.4f dB (+-0.01)\n", o);
        CHECK (std::fabs (o + 3) < 0.01, "(d) output gain");
    }

    // (e) offline == RT: any block size gives the same output (5 bands all compressing, look-ahead 2 ms; and 3 bands, none)
    {
        bool same = true;
        for (int la : { 0, 2 })
        {
            mbSet (p, la == 0 ? 3 : 5, 4);
            for (int b = 0; b < kMbMaxBands; ++b) p[kMbBandBase + 5 * b] = -40;
            p[kMbLookParam] = (float) la;
            Buf ref = noiseBuf (20000);
            mbRun (p, ref, 480);
            for (int block : { 64, 128, 333 })
            {
                Buf b = noiseBuf (20000);
                mbRun (p, b, block);
                same = same && hashBuf (b) == hashBuf (ref);
            }
        }
        CHECK (same, "(e) multiband: offline == RT for any block size (bit-identical)");
    }

    // (f) look-ahead: with nothing compressing the output is the plain output delayed by the latency, bit for bit; on a
    //     loud onset the look-ahead keeps the first peak lower (the gain is already down when it arrives)
    {
        mbSet (p, 4, 1);
        Buf a = noiseBuf (20000), d = noiseBuf (20000);
        mbRun (p, a, 512);
        p[kMbLookParam] = 5;
        mbRun (p, d, 512);
        bool shifted = true;
        for (int i = 0; i < 240; ++i) shifted = shifted && d.l[(size_t) i] == 0.0f && d.r[(size_t) i] == 0.0f;
        for (int i = 240; i < 20000; ++i) shifted = shifted && d.l[(size_t) i] == a.l[(size_t) (i - 240)] && d.r[(size_t) i] == a.r[(size_t) (i - 240)];
        CHECK (shifted, "(f) look-ahead with no compression = the plain output delayed by 240 frames (bit-identical)");

        auto onsetPeak = [&] (float laMs) {
            mbSet (p, 3, 1);
            p[kMbBandBase + 5] = -30; p[kMbBandBase + 6] = 10; p[kMbBandBase + 7] = 2; // mid band: 10:1, 2 ms attack
            p[kMbLookParam] = laMs;
            Buf b; b.l.assign (48000, 0.0f); b.r.assign (48000, 0.0f);
            for (int i = 24000; i < 48000; ++i) b.l[(size_t) i] = b.r[(size_t) i] = (float) (0.9 * std::sin (6.283185307179586 * 1000.0 * (i - 24000) / kRate));
            mbRun (p, b, 256);
            const int from = 24000 + mbLook (p, kRate);
            float pk = 0;
            for (int i = from; i < from + 240; ++i) pk = std::max (pk, std::fabs (b.l[(size_t) i]));
            return 20.0 * std::log10 (pk + 1e-30);
        };
        const double noLa = onsetPeak (0), withLa = onsetPeak (5);
        std::printf ("  1 kHz onset at -0.9 dBFS, mid band 10:1: first 5 ms peak %.2f dBFS without, %.2f dBFS with 5 ms look-ahead\n", noLa, withLa);
        CHECK (withLa < noLa - 3.0, "(f) look-ahead lowers the onset peak by more than 3 dB");
    }

    // (g) changing the band count while running stays finite (state restarts) and the bands keep summing flat
    {
        mbSet (p, 3, 1);
        Fx fx; Meter m;
        Buf b = sineBuf (700.0, 0.3, 48000);
        bool finite = true;
        for (int o = 0; o < 48000; o += 480)
        {
            p[0] = o < 24000 ? 3.0f : 5.0f;
            fx.process (FxType::Multiband, p, b.l.data() + o, b.r.data() + o, 480, kRate, nullptr, m);
        }
        for (float v : b.l) finite = finite && std::isfinite (v);
        const double g = rmsDb (b.l, 36000, 48000) - rmsDb (sineBuf (700.0, 0.3, 48000).l, 36000, 48000);
        std::printf ("  band count 3 -> 5 during playback: finite %d, 700 Hz after the change %.4f dB\n", (int) finite, g);
        CHECK (finite && std::fabs (g) < 0.05, "(g) band count change");
    }

    // (h) crossover frequencies out of order are kept ascending (no folded bands): flat sum still holds
    {
        mbSet (p, 5, 1);
        p[1] = 5000; p[2] = 200; p[3] = 200; p[4] = 30000;
        double f[kMbMaxBands - 1];
        const int s = mbSplits (p, kRate, f);
        bool asc = s == 4;
        for (int k = 1; k < s; ++k) asc = asc && f[k] >= f[k - 1] * 1.2 - 1e-9;
        asc = asc && f[s - 1] <= 0.45 * kRate;
        const double g = std::max (std::fabs (mbGainDb (p, 300.0)), std::fabs (mbGainDb (p, 7000.0)));
        std::printf ("  unordered crossovers -> %.0f / %.0f / %.0f / %.0f Hz, flat within %.4f dB\n", f[0], f[1], f[2], f[3], g);
        CHECK (asc && g < 0.05, "(h) crossovers kept ascending and flat");
    }

    // (i) engine chain: look-ahead reported as chain latency (PDC), no allocation, identical at 64 / 480 frames
    auto render = [] (int block, int& latency) {
        Engine e; e.setSampleRate (kRate);
        Controller c (e);
        GraphSpec g; g.master = 1.0f;
        TrackSpec t; t.id = "a"; t.gain = 1.0f;
        Clip s; s.start = 0; s.length = 48000; s.source = Source::Sine; s.freq = 220.0f; s.amp = 0.5f; t.clips.push_back (s);
        g.tracks.push_back (t);
        CHECK (c.setGraph (g).empty(), "setGraph");
        InsertSpec mb; mb.type = (uint8_t) FxType::Multiband; defaultParams (FxType::Multiband, mb.p.data()); mb.mix = 1.0f;
        mb.p[0] = 5; mb.p[kMbLookParam] = 2;
        CHECK (c.setInsert ("a", 0, mb).empty(), "setInsert multiband");
        latency = c.chainLatency ("a", kRate);
        CHECK (c.play (0).empty(), "play");
        Buf out; out.l.assign (48000, 0.0f); out.r.assign (48000, 0.0f);
        gAllocs.store (0);
        for (int f = 0; f < 48000; f += block)
        {
            gRtGuard = true;
            e.render (out.l.data() + f, out.r.data() + f, std::min (block, 48000 - f));
            gRtGuard = false;
        }
        CHECK (gAllocs.load() == 0, "no allocation in render with a multiband compressor");
        return hashBuf (out);
    };
    int l480 = -1, l64 = -1;
    const uint64_t h480 = render (480, l480), h64 = render (64, l64);
    std::printf ("  engine chain latency with 2 ms look-ahead: %d frames (96)\n", l480);
    CHECK (l480 == 96 && l64 == 96, "(i) engine: multiband look-ahead reported as chain latency");
    CHECK (h480 == h64, "(i) engine: multiband render identical at 64 / 480 frames");
}

// CPU of one multiband insert (5 bands, look-ahead on = both crossover trees): % of one core at 48 kHz, 256-frame blocks.
static void benchMultiband()
{
    float p[kParams];
    mbSet (p, 5, 4);
    for (int la : { 0, 5 })
    {
        p[kMbLookParam] = (float) la;
        Buf b = noiseBuf (480000);
        const auto t0 = std::chrono::steady_clock::now();
        mbRun (p, b, 256);
        const double sec = std::chrono::duration<double> (std::chrono::steady_clock::now() - t0).count();
        std::printf ("  cpu multiband 5 bands, look-ahead %d ms: %.3f %% of one core (48 kHz)\n", la, 100.0 * sec / 10.0);
    }
}
