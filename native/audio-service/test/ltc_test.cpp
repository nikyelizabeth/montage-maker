// ST6b LTC encoder/decoder fixtures (src/Ltc.h). Plain C++17, deterministic. Run: build/Release/mm-ltc-test.exe
#include "Ltc.h"
#include "LtcPort.h"

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <new>
#include <vector>

static std::atomic<bool> guard { false };
static std::atomic<size_t> guardedAllocs { 0 };
void* operator new (size_t n) { if (guard) guardedAllocs.fetch_add (1); if (auto* p = std::malloc (n ? n : 1)) return p; throw std::bad_alloc(); }
void* operator new[] (size_t n) { return ::operator new (n); }
void operator delete (void* p) noexcept { std::free (p); }
void operator delete[] (void* p) noexcept { std::free (p); }
void operator delete (void* p, size_t) noexcept { std::free (p); }
void operator delete[] (void* p, size_t) noexcept { std::free (p); }

using namespace mm::ltc;

static int failures = 0;
#define CHECK(c, ...) do { if (! (c)) { ++failures; std::printf ("FAIL %s:%d: ", __FILE__, __LINE__); std::printf (__VA_ARGS__); std::printf ("\n"); } } while (0)

static const char* rateName (int id)
{
    static const char* names[] = { "23.976", "24", "25", "29.97DF", "29.97NDF", "30" };
    return names[id];
}

struct Gen { std::vector<float> buf; double frameLen = 0; };

static Gen generate (int sr, int rateId, Tc start, uint32_t ub, double seconds, float amp = 0.5f, int32_t speedPpm = 1000000)
{
    Rate r {};
    rateFromId (rateId, r);
    Encoder e;
    e.configure (sr, r, amp, speedPpm);
    e.locate (tcToFrames (start, r), 0.0, ub);
    Gen g;
    g.buf.resize ((size_t) (seconds * sr));
    for (size_t at = 0; at < g.buf.size(); at += 480) e.render (g.buf.data() + at, (int) std::min<size_t> (480, g.buf.size() - at));
    g.frameLen = e.frameSamples();
    return g;
}

static std::vector<Decoded> decode (const std::vector<float>& x, int sr, int block = 256)
{
    Decoder d;
    d.configure (sr);
    std::vector<Decoded> all;
    Decoded tmp[8];
    for (size_t at = 0; at < x.size(); at += (size_t) block)
    {
        const int n = (int) std::min<size_t> ((size_t) block, x.size() - at);
        const int got = d.process (x.data() + at, n, (int64_t) at, tmp, 8);
        for (int i = 0; i < got; ++i) all.push_back (tmp[i]);
    }
    return all;
}

/** Every decoded frame must sit where the generator put it (no false frames) and frames must be consecutive. */
static int verify (const char* what, const std::vector<Decoded>& got, const Rate& r, Tc start, uint32_t ub, double frameLen,
                   double totalFrames, int dir, double reverseLen = 0)
{
    const int64_t f0 = tcToFrames (start, r), day = framesPerDay (r);
    int bad = 0;
    for (size_t i = 0; i < got.size(); ++i)
    {
        const auto& d = got[i];
        int64_t k = tcToFrames (d.frame.tc, r) - f0;
        if (k < -day / 2) k += day;
        const double expect = dir > 0 ? (double) k * frameLen : reverseLen - (double) k * frameLen;
        const double err = d.tcSample - expect;
        if (d.dir != dir || err > 1.0 || err < -1.0 || d.frame.userBits != ub || d.frame.drop != r.drop || ! d.parityOk)
        {
            if (++bad < 4) std::printf ("  %s frame %lld: dir %d err %.3f ub %08x drop %d parity %d\n", what, (long long) k, d.dir, err, d.frame.userBits, (int) d.frame.drop, (int) d.parityOk);
        }
        if (i > 0)
        {
            int64_t step = tcToFrames (d.frame.tc, r) - tcToFrames (got[i - 1].frame.tc, r);
            if (step > day / 2) step -= day;
            if (step < -day / 2) step += day;
            if (step != dir && ++bad < 4) std::printf ("  %s non-consecutive step %lld at %zu\n", what, (long long) step, i);
        }
    }
    // Missing at most the first 2 frames (decoder lock) and the last partial frame.
    if ((double) got.size() < totalFrames - 3.0) { ++bad; std::printf ("  %s decoded %zu of %.1f frames\n", what, got.size(), totalFrames); }
    return bad;
}

int main()
{
    // 1. pack/unpack round trip, parity, BCD validation, drop-frame maths.
    {
        int cases = 0;
        for (int id = 0; id < 6; ++id)
        {
            Rate r {};
            rateFromId (id, r);
            for (int64_t f = 0; f < framesPerDay (r); f += 7919)
            {
                Frame in;
                in.tc = framesToTc (f, r);
                in.userBits = (uint32_t) (f * 2654435761u);
                uint8_t b[80];
                packFrame (in, r, b);
                Frame out;
                bool parity = false;
                const bool ok = unpackFrame (b, out, parity);
                CHECK (ok && out.tc == in.tc && out.userBits == in.userBits && out.drop == r.drop && parity, "round trip %s frame %lld", rateName (id), (long long) f);
                CHECK (tcToFrames (in.tc, r) == f, "frames<->tc %s %lld", rateName (id), (long long) f);
                ++cases;
            }
        }
        Rate df {};
        rateFromId (3, df);
        const Tc a = framesToTc (tcToFrames (Tc { 0, 0, 59, 29 }, df) + 1, df);
        CHECK (a == (Tc { 0, 1, 0, 2 }), "DF skips frames 0 and 1 at minute 1");
        const Tc b10 = framesToTc (tcToFrames (Tc { 0, 9, 59, 29 }, df) + 1, df);
        CHECK (b10 == (Tc { 0, 10, 0, 0 }), "DF keeps frame 0 at minute 10");
        CHECK (framesPerDay (df) == 2589408, "DF frames per day");
        uint8_t bad[80];
        Frame fr;
        fr.tc = Tc { 1, 2, 3, 4 };
        packFrame (fr, df, bad);
        bad[0] = 1; bad[1] = 0; bad[2] = 1; bad[3] = 1; // frame units 13: invalid BCD
        bool parity = false;
        CHECK (! unpackFrame (bad, fr, parity), "invalid BCD rejected");
        std::printf ("LTC frame pack/unpack: %d cases pass\n", cases);
    }

    // 2. Every rate at 44.1 / 48 / 96 kHz across minute, hour and midnight boundaries, odd block sizes.
    {
        int runs = 0;
        const int rates[] = { 44100, 48000, 96000 };
        for (int sr : rates)
            for (int id = 0; id < 6; ++id)
            {
                Rate r {};
                rateFromId (id, r);
                const Tc start = id == 3 ? Tc { 0, 0, 59, 25 } : (id == 2 ? Tc { 23, 59, 58, 0 } : Tc { 0, 59, 59, 20 });
                const uint32_t ub = 0x1234abcdu ^ (uint32_t) (sr + id);
                const Gen g = generate (sr, id, start, ub, 4.0);
                const auto got = decode (g.buf, sr, 97 + id * 31);
                const int bad = verify (rateName (id), got, r, start, ub, g.frameLen, (double) g.buf.size() / g.frameLen, 1);
                CHECK (bad == 0, "rate %s at %d Hz", rateName (id), sr);
                ++runs;
            }
        std::printf ("LTC rates: %d rate/sample-rate runs pass (sub-sample position within 1 sample)\n", runs);
    }

    // 3. Varispeed +/-10 %: decodes and measures the speed.
    {
        for (int id : { 0, 3, 5 })
            for (int32_t ppm : { 900000, 1100000 })
            {
                Rate r {};
                rateFromId (id, r);
                const Tc start { 10, 0, 0, 0 };
                const Gen g = generate (48000, id, start, 0xdeadbeefu, 4.0, 0.5f, ppm);
                const auto got = decode (g.buf, 48000);
                CHECK (verify ("varispeed", got, r, start, 0xdeadbeefu, g.frameLen, (double) g.buf.size() / g.frameLen, 1) == 0, "varispeed %s %d ppm", rateName (id), ppm);
                if (! got.empty())
                {
                    const double measured = got.back().frameSamples;
                    CHECK (measured > g.frameLen * 0.99 && measured < g.frameLen * 1.01, "speed estimate %.2f vs %.2f", measured, g.frameLen);
                }
            }
        std::printf ("LTC varispeed: 0.9x and 1.1x pass at 23.976, 29.97DF, 30\n");
    }

    // 4. Reverse playback: time-reversed signal decodes as descending timecode, position at the frame's bit 0.
    {
        for (int id : { 2, 3, 5 })
        {
            Rate r {};
            rateFromId (id, r);
            const Tc start { 1, 0, 0, 0 };
            Gen g = generate (48000, id, start, 0x0f0f0f0fu, 4.0);
            const size_t n = g.buf.size();
            std::vector<float> rev (n);
            for (size_t i = 0; i < n; ++i) rev[i] = g.buf[n - 1 - i];
            const auto got = decode (rev, 48000);
            CHECK (verify ("reverse", got, r, start, 0x0f0f0f0fu, g.frameLen, (double) n / g.frameLen, -1, (double) n) == 0, "reverse %s", rateName (id));
        }
        std::printf ("LTC reverse: 25, 29.97DF, 30 pass\n");
    }

    // 5. Level independence: -46 dBFS, full scale, inverted polarity, with noise.
    {
        Rate r {};
        rateFromId (4, r);
        const Tc start { 2, 30, 0, 0 };
        uint32_t lcg = 12345;
        for (float amp : { 0.005f, 1.0f, -0.5f })
        {
            Gen g = generate (48000, 4, start, 7u, 4.0, amp);
            for (auto& v : g.buf)
            {
                lcg = lcg * 1664525u + 1013904223u;
                v += std::fabs (amp) * 0.1f * ((float) (lcg >> 8) / 8388608.0f - 1.0f);
            }
            const auto got = decode (g.buf, 48000);
            CHECK (verify ("level", got, r, start, 7u, g.frameLen, (double) g.buf.size() / g.frameLen, 1) == 0, "amplitude %.3f", amp);
        }
        std::printf ("LTC level: -46 dBFS, 0 dBFS, inverted, +10%% noise pass\n");
    }

    // 6. Dropout: 0.5 s of silence; no false frames, relock within 3 frames after the signal returns.
    {
        Rate r {};
        rateFromId (2, r);
        const Tc start { 5, 0, 0, 0 };
        Gen g = generate (48000, 2, start, 0u, 6.0);
        for (size_t i = 96000; i < 120000; ++i) g.buf[i] = 0.f;
        const auto got = decode (g.buf, 48000);
        int bad = 0;
        const int64_t f0 = tcToFrames (start, r);
        double firstAfter = -1;
        for (const auto& d : got)
        {
            const double expect = (double) (tcToFrames (d.frame.tc, r) - f0) * g.frameLen;
            if (std::fabs (d.tcSample - expect) > 1.0) ++bad;
            if (d.tcSample >= 95000 && d.tcSample < 120000 - 1) ++bad; // nothing decoded from inside the gap
            if (firstAfter < 0 && d.tcSample >= 120000) firstAfter = d.tcSample;
        }
        CHECK (bad == 0, "dropout: %d bad frames", bad);
        CHECK (firstAfter >= 0 && firstAfter - 120000 <= 3 * g.frameLen, "relock after dropout at %.0f", firstAfter);
        std::printf ("LTC dropout: 0.5 s gap, no false frames, relock %.1f frames after signal returns\n", (firstAfter - 120000) / g.frameLen);
    }

    // 7. RT safety: encoder render + decoder process allocate nothing.
    {
        Rate r {};
        rateFromId (3, r);
        Encoder e;
        e.configure (48000, r);
        e.locate (0, 0.0, 0);
        Decoder d;
        d.configure (48000);
        float block[256];
        Decoded out[4];
        int frames = 0;
        guardedAllocs = 0;
        guard = true;
        for (int i = 0; i < 48000 * 2 / 256; ++i)
        {
            e.render (block, 256);
            frames += d.process (block, 256, (int64_t) i * 256, out, 4);
        }
        guard = false;
        CHECK (guardedAllocs.load() == 0, "allocations in RT path");
        CHECK (frames > 55, "RT loop decoded %d frames", frames);
        std::printf ("LTC RT: 2 s encode+decode, %d frames, allocations=%zu\n", frames, guardedAllocs.load());
    }

    // 8. LtcPort (device callback path): leader on output 2 + loopback reader, 3 s of 512-sample callbacks, no allocation.
    {
        static mmltc::Port port; // static: the queue is large; construction is outside the guard anyway
        port.setSampleRate (48000);
        mmltc::Settings s;
        s.reader = true; s.leader = true; s.loopback = true; s.leaderChannel = 1; s.rateId = 4; s.offsetFrames = 108000; s.userBits = 0xa5a5a5a5u;
        port.set (s);
        static float l[512], r[512];
        float* outs[2] = { l, r };
        int64_t playhead = 0;
        guardedAllocs = 0;
        guard = true;
        for (int b = 0; b < 48000 * 3 / 512; ++b)
        {
            playhead += 512;
            port.process (nullptr, 0, outs, 2, 0, 512, playhead, true, (int64_t) b * 10666667);
        }
        guard = false;
        mmltc::Event e;
        int n = 0, bad = 0;
        int64_t prev = -1;
        Rate rr {};
        rateFromId (4, rr);
        while (port.pop (e))
        {
            const int64_t f = tcToFrames (Tc { e.hours, e.minutes, e.seconds, e.frames }, rr);
            if ((prev >= 0 && f != prev + 1) || e.userBits != 0xa5a5a5a5u) ++bad;
            prev = f;
            ++n;
        }
        CHECK (guardedAllocs.load() == 0, "LtcPort allocations");
        CHECK (n >= 85 && bad == 0 && port.leaderRunning(), "LtcPort loopback: %d frames, %d bad", n, bad);
        CHECK (r[100] != 0.f && l[100] == 0.f, "leader writes only its channel");
        std::printf ("LtcPort: 3 s leader+loopback callbacks, %d frames decoded, allocations=%zu\n", n, guardedAllocs.load());
    }

    if (failures) { std::printf ("LTC FAILED (%d)\n", failures); return 1; }
    std::printf ("LTC all pass\n");
    return 0;
}
