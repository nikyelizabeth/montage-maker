// MX-racksb cp1: the native rack routing gives the same layer gains and voice-cap results as src/shared/music/rack.ts
// (the same cases are asserted in test/music-racks-runtime.test.ts).
#include "RackRoute.h"
#include <cmath>
#include <cstdio>

static int failures = 0;
#define CHECK(c) do { if (! (c)) { std::printf ("FAIL line %d: %s\n", __LINE__, #c); ++failures; } } while (0)

static mmrack::Snapshot snapshot()
{   // low: keys 0..59 fade 4, gain 1; high: keys 60..127, vel 64..127, gain -12 dB; spare: pass-through
    mmrack::Snapshot s;
    s.layerCount = 3;
    s.layers[0] = { 0, 0, 59, 4, 1, 127, 0, 1.0f, false };
    s.layers[1] = { 1, 60, 127, 0, 64, 127, 0, std::pow (10.0f, -12.0f / 20.0f), false };
    s.layers[2] = { 2, 0, 127, 0, 1, 127, 0, 1.0f, true };
    return s;
}

int main()
{
    const auto s = snapshot();
    std::array<mmrack::Hit, mmrack::kMaxLayers> out {};
    int n = mmrack::route (s, 30, 100, out);
    CHECK (n == 1 && out[0].layer == 0 && std::fabs (out[0].gain - 1.0f) < 1e-6f);
    n = mmrack::route (s, 59, 100, out);
    CHECK (n == 1 && std::fabs (out[0].gain - 0.2f) < 1e-6f);
    n = mmrack::route (s, 57, 100, out);
    CHECK (n == 1 && std::fabs (out[0].gain - 0.6f) < 1e-6f);
    n = mmrack::route (s, 55, 100, out);
    CHECK (n == 1 && std::fabs (out[0].gain - 1.0f) < 1e-6f);
    CHECK (mmrack::route (s, 60, 63, out) == 0);
    n = mmrack::route (s, 72, 100, out);
    CHECK (n == 1 && out[0].layer == 1 && out[0].slot == 1 && std::fabs (out[0].gain - std::pow (10.0f, -12.0f / 20.0f)) < 1e-6f);

    std::array<int, mmrack::kMaxVoices> stolen {};
    int sn = 0;
    mmrack::Voices v;
    v.configure (4, mmrack::Policy::DropOldest);
    for (int k = 60; k < 68; ++k) v.noteOn (k, 1, stolen, sn);
    CHECK (v.active() == 4 && v.dropped() == 4);
    CHECK (v.noteOn (80, 2, stolen, sn) == 2 && sn == 2 && stolen[0] == 64 && stolen[1] == 65 && v.active() == 4);
    CHECK (v.noteOff (80) == 2);
    mmrack::Voices d;
    d.configure (4, mmrack::Policy::DropNewest);
    CHECK (d.noteOn (60, 3, stolen, sn) == 3);
    CHECK (d.noteOn (61, 2, stolen, sn) == 0 && d.active() == 3 && d.dropped() == 2);
    mmrack::Voices b;
    b.configure (2, mmrack::Policy::DropOldest);
    CHECK (b.noteOn (60, 5, stolen, sn) == 2 && b.active() == 2);

    if (failures == 0) std::printf ("rack route: all checks passed\n");
    return failures == 0 ? 0 : 1;
}
