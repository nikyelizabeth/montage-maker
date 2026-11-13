// HW-SCARLETT-2f: mmxrun::Filter turns spurious WASAPI discontinuity flags into real dropouts only.
#include "XrunFilter.h"
#include <cstdio>

static int failures = 0;
#define CHECK(c) do { if (! (c)) { std::printf ("FAIL line %d: %s\n", __LINE__, #c); ++failures; } } while (0)

int main()
{
    // 441 frames at 44.1 kHz = 10 ms per block. A healthy device renders one block per 10 ms.
    {
        mmxrun::Filter f;
        f.reset (0, 0.0, 441, 44100.0);
        int raw = 0;
        for (int i = 1; i <= 600; ++i) // 6 s polled every 10 ms; a discontinuity flag every 8th poll (~12/s) but no lost frames
        {
            if (i % 8 == 0) ++raw;
            f.poll (raw, (uint64_t) i, i * 10.0);
        }
        CHECK (raw > 70);
        CHECK (f.count() == 0);
    }
    // Callback jitter of one block (a 10 ms poll sees 0 or 2 blocks) is not a dropout either.
    {
        mmxrun::Filter f;
        f.reset (0, 0.0, 441, 44100.0);
        int raw = 0;
        uint64_t blocks = 0;
        for (int i = 1; i <= 400; ++i)
        {
            blocks += (i % 2 == 0) ? 2 : 0;
            if (i % 4 == 0) ++raw;
            f.poll (raw, blocks, i * 10.0);
        }
        CHECK (f.count() == 0);
    }
    // A real underflow (forced): the engine renders nothing for 60 ms while a flag arrives -> counted, once.
    {
        mmxrun::Filter f;
        f.reset (0, 0.0, 441, 44100.0);
        uint64_t blocks = 0;
        int raw = 0;
        for (int i = 1; i <= 100; ++i) { ++blocks; f.poll (raw, blocks, i * 10.0); }
        CHECK (f.count() == 0);
        raw = 1;
        for (int i = 101; i <= 106; ++i) f.poll (raw, blocks, i * 10.0); // stall: no blocks rendered for 6 polls
        CHECK (f.count() == 1);
        for (int i = 107; i <= 200; ++i) { blocks += 1; f.poll (raw, blocks, i * 10.0); }
        CHECK (f.count() == 1);
    }
    // Unarmed (no device cadence known): the raw counter passes through.
    {
        mmxrun::Filter f;
        f.reset (0, 0.0, 0, 44100.0);
        CHECK (f.poll (5, 0, 100.0) == 5);
    }
    std::printf (failures == 0 ? "xrun filter: all passed\n" : "xrun filter: %d failed\n", failures);
    return failures == 0 ? 0 : 1;
}
