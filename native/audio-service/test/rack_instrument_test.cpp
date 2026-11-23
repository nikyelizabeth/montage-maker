// MX-racksc cp1/cp2: an instrument rack (RackInstrumentSource) over two real hosted instruments (the test-only Mirage Stub
// Instrument: 0.25 on every channel while a note is held). Two layers split the keyboard: slot 0 keys 0..59 at gain 1, slot 1
// keys 60..127 at gain 0.5. Through the real mmmidi::Handoff -> SourceHost routing the output must equal the TS routing
// (src/shared/music/rack.ts, same case table as rack_route_test.cpp):
//   key 50 -> 0.25 (slot 0 only), key 70 -> 0.125 (slot 1 at 0.5), both held -> 0.375, outside every zone -> silence,
//   macro fold (cp2): re-publishing the snapshot with slot 1 gain 0 / 0.5 / 1 moves that layer to 0 / 0.125 / 0.25,
//   voice cap 1 (dropOldest): a second held note steals the first (only the newest sounds).
//   mm-rack-instrument-test.exe <path to MirageStubInstrument.vst3>      exit 0 = all passed
#include <juce_core/juce_core.h>
#include <juce_audio_basics/juce_audio_basics.h>
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include "../src/SourceHost.h"
#include "../src/PluginHostSupervisor.h"
#include <timeapi.h>

#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

static int gFailed = 0;
#define CHECK(cond, msg) do { if (! (cond)) { std::printf ("  FAIL: %s (%s:%d)\n", msg, __FILE__, __LINE__); ++gFailed; } } while (0)

constexpr uint32_t kFrames = 256;

static std::wstring exeDir()
{
    wchar_t b[MAX_PATH]; DWORD n = GetModuleFileNameW (nullptr, b, MAX_PATH);
    std::wstring p (b, n);
    return p.substr (0, p.find_last_of (L'\\'));
}

static mmmidi::Event ev (int64_t sample, bool on, uint32_t id, uint8_t note)
{
    mmmidi::Event e; e.sample = sample; e.track = 1; e.id = id; e.kind = on ? mmmidi::Kind::NoteOn : mmmidi::Kind::NoteOff;
    e.channel = 0; e.number = note; e.value = on ? 100 : 0; return e;
}

static mmrack::Snapshot splitRack (float gain1, int cap = 16)
{
    mmrack::Snapshot s;
    s.voiceCap = cap; s.layerCount = 2;
    s.layers[0].slot = 0; s.layers[0].passThrough = false; s.layers[0].keyLo = 0;  s.layers[0].keyHi = 59;  s.layers[0].gain = 1.0f;
    s.layers[1].slot = 1; s.layers[1].passThrough = false; s.layers[1].keyLo = 60; s.layers[1].keyHi = 127; s.layers[1].gain = gain1;
    return s;
}

struct Rig
{
    mmrt::Engine engine { true };
    std::unique_ptr<mmrt::Controller> ctl;
    std::shared_ptr<mmmidi::Handoff> handoff = std::make_shared<mmmidi::Handoff>();
    std::shared_ptr<mmsynth::SourceHost> host;
    std::shared_ptr<mmsynth::RackInstrumentSource> rack;
    std::shared_ptr<mmsynth::PluginInstrumentLink> link0 = std::make_shared<mmsynth::PluginInstrumentLink>();
    std::shared_ptr<mmsynth::PluginInstrumentLink> link1 = std::make_shared<mmsynth::PluginInstrumentLink>();
    std::vector<float> l, r;
    int64_t at = 0;
    uint32_t ids = 1;

    bool build()
    {
        engine.setSampleRate (48000.0);
        ctl = std::make_unique<mmrt::Controller> (engine);
        std::string err;
        host = mmsynth::SourceHost::create (engine, handoff, handoff->generation(), err);
        if (! host) { std::printf ("  host: %s\n", err.c_str()); return false; }
        rack = host->addRack (1, { link0, link1 }, err);
        if (! rack) { std::printf ("  addRack: %s\n", err.c_str()); return false; }
        rack->publish (splitRack (0.5f));
        mmrt::GraphSpec g;
        mmrt::TrackSpec a; a.id = "a"; a.gain = 1.0f; a.pan = 0.0f; a.instrument = rack;
        g.tracks.push_back (a);
        err = ctl->setGraph (g);
        if (! err.empty()) { std::printf ("  setGraph: %s\n", err.c_str()); return false; }
        if (! host->activate()) return false;
        ctl->play (0);
        return true;
    }
    void span()
    {
        float bl[kFrames], br[kFrames];
        host->dispatch ((int) kFrames);
        engine.render (bl, br, (int) kFrames);
        l.insert (l.end(), bl, bl + kFrames); r.insert (r.end(), br, br + kFrames);
        at += kFrames;
        Sleep (5);
    }
    void run (int spans) { for (int i = 0; i < spans; ++i) span(); }
    void push (const std::vector<mmmidi::Event>& es) { CHECK (handoff->pushBatch (es.data(), es.size()), "pushBatch"); }
    // Plays `notes` held from block b0+2 for 6 blocks, returns the level of the last block (both channels equal), then releases.
    float hold (const std::vector<uint8_t>& notes)
    {
        const int64_t b0 = at / kFrames;
        std::vector<mmmidi::Event> es;
        for (auto n : notes) es.push_back (ev ((b0 + 2) * kFrames + 10, true, ids++, n));
        for (auto n : notes) es.push_back (ev ((b0 + 9) * kFrames + 10, false, ids++, n));
        push (es);
        run (7);
        const float v = l[(size_t) (at - 1)];
        CHECK (l[(size_t) (at - 1)] == r[(size_t) (at - 1)], "both channels carry the same level");
        run (6); // release + settle
        return v;
    }
};

#undef near // windows.h macro
static bool near (float a, float b) { return std::fabs (a - b) < 1e-5f; }

int wmain (int argc, wchar_t** argv)
{
    if (argc != 2) { std::printf ("usage: mm-rack-instrument-test <MirageStubInstrument.vst3>\n"); return 2; }
    timeBeginPeriod (1);
    mmph::HostedSlot s0, s1;
    mmph::HostConfig c; c.channels = 2; c.blockFrames = kFrames; c.rate = 48000; c.instrument = true; c.maxMidi = 16;
    mmph::HostLaunch launch; launch.hostExe = exeDir() + L"\\mm-plugin-host.exe"; launch.pluginPath = argv[1]; launch.sandboxed = false; launch.memoryLimitMb = 1024;
    CHECK (s0.configure (c, launch) && s1.configure (c, launch), "configure two instrument slots");
    CHECK (s0.start() == mmph::HostState::Ready && s1.start() == mmph::HostState::Ready, "both stub instrument hosts ready");
    if (gFailed) return 1;

    Rig g;
    CHECK (g.build(), "engine + SourceHost + RackInstrumentSource");
    g.link0->client.store (&s0.client, std::memory_order_release);
    g.link1->client.store (&s1.client, std::memory_order_release);
    g.run (4);

    std::printf ("key split: 50 -> slot 0 (gain 1), 70 -> slot 1 (gain 0.5)\n");
    float v = g.hold ({ 50 });  std::printf ("  key 50: %.5f\n", v);  CHECK (near (v, 0.25f), "key 50 plays slot 0 at 0.25");
    v = g.hold ({ 70 });        std::printf ("  key 70: %.5f\n", v);  CHECK (near (v, 0.125f), "key 70 plays slot 1 at 0.125");
    v = g.hold ({ 50, 70 });    std::printf ("  both:   %.5f\n", v);  CHECK (near (v, 0.375f), "both layers sum to 0.375");

    std::printf("macro fold: slot 1 gain 0 / 0.5 / 1 re-published\n");
    const float gains[] = { 0.0f, 0.5f, 1.0f }, want[] = { 0.0f, 0.125f, 0.25f };
    for (int i = 0; i < 3; ++i)
    {
        g.rack->publish (splitRack (gains[i]));
        g.run (2);
        v = g.hold ({ 70 });
        std::printf ("  gain %.1f: %.5f\n", gains[i], v);
        CHECK (near (v, want[i]), "macro-folded layer gain arrives");
    }

    std::printf ("voice cap 1 (dropOldest): the second held note steals the first\n");
    g.rack->publish (splitRack (1.0f, 1));
    g.run (2);
    v = g.hold ({ 50, 70 });
    std::printf ("  cap 1: %.5f (dropped %llu)\n", v, (unsigned long long) g.rack->droppedVoices());
    CHECK (near (v, 0.25f), "only the newest voice sounds");
    CHECK (g.rack->droppedVoices() >= 1, "steal counted");

    std::printf ("outside every zone: silence\n");
    mmrack::Snapshot narrow = splitRack (1.0f);
    narrow.layers[0].keyHi = 40; narrow.layers[1].keyLo = 80;
    g.rack->publish (narrow);
    g.run (2);
    const auto before = g.rack->unrouted();
    v = g.hold ({ 60 });
    CHECK (near (v, 0.0f), "unrouted key is silent");
    CHECK (g.rack->unrouted() > before, "unrouted note counted");

    std::printf (gFailed == 0 ? "ALL PASSED\n" : "%d FAILED\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}
