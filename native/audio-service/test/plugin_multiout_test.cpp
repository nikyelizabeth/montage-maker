// DAW-G2 cp1: a multi-output hosted VST3 instrument routes each output bus to its own mixer channel (track). The real
// mm-plugin-host.exe child (trusted containment) hosts the test-only Mirage Stub MultiOut (buses Main/Kick/Snare output
// 0.125 / 0.25 / 0.5 while a note is held, sample-exact at the MIDI offsets). The instrument slot is configured with 6
// channels (3 stereo buses). Track "a" plays bus 0 (PluginInstrumentSource); tracks "k" and "s" play buses 1 and 2
// (PluginInstrumentBusSource taps); "k" comes BEFORE "a" in the graph (render order must not matter). Checks:
//   - the host enabled all 3 buses (header outputs = 3);
//   - all three tracks: the mix is exactly 0.875 from sample k of the next block after note-on to sample k2 of the next
//     block after note-off, 0 elsewhere (every bus has its edge on the same sample: the values are powers of two);
//   - one track at a time (the others at gain 0): exactly that bus's value (each bus reaches its own channel);
//   - the same with a 2-thread graph worker pool (linked sources render serially, no race, same output);
//   - offline lockstep: zero latency, exact;
//   - optional 2nd argument (single-bus Mirage Stub Instrument in a 6-channel slot): the plugin keeps its main bus
//     (header outputs = 1), the taps are silent, the main bus plays 0.25.
//   mm-plugin-multiout-test.exe <MirageStubMultiOut.vst3> [MirageStubInstrument.vst3]      exit 0 = all passed
#include <juce_core/juce_core.h>
#include <juce_audio_basics/juce_audio_basics.h>
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include "../src/SourceHost.h"
#include "../src/PluginHostSupervisor.h"
#include "../src/GraphWorkers.h"
#include <timeapi.h>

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

static mmmidi::Event ev (int64_t sample, bool on, uint32_t id, uint8_t note = 60)
{
    mmmidi::Event e; e.sample = sample; e.track = 1; e.id = id; e.kind = on ? mmmidi::Kind::NoteOn : mmmidi::Kind::NoteOff;
    e.channel = 0; e.number = note; e.value = on ? 100 : 0; return e;
}

struct Rig
{
    mmrt::Engine engine { true };
    std::unique_ptr<mmrt::Controller> ctl;
    std::shared_ptr<mmmidi::Handoff> handoff = std::make_shared<mmmidi::Handoff>();
    std::shared_ptr<mmsynth::SourceHost> host;
    std::shared_ptr<mmsynth::PluginInstrumentSource> source;
    std::shared_ptr<mmsynth::PluginInstrumentLink> link = std::make_shared<mmsynth::PluginInstrumentLink>();
    std::vector<float> l, r;
    int64_t at = 0;
    uint32_t ids = 1;
    bool lockstep = false;
    int workers = 0;
    float gA = 1.0f, gK = 1.0f, gS = 1.0f;
    std::vector<std::pair<std::string, int32_t>> latency; // PDC: own latency per track (what the service's syncLatency reports)
    mmph::PluginInsert* insertK = nullptr;                // PDC: an effect insert on track k (published after the graph)

    bool build()
    {
        engine.setSampleRate (48000.0);
        if (workers > 0 && ! engine.setWorkerHost (std::make_unique<mmrt::GraphWorkers> (engine, workers, false))) { std::printf ("  workers refused\n"); return false; }
        ctl = std::make_unique<mmrt::Controller> (engine);
        std::string err;
        host = mmsynth::SourceHost::create (engine, handoff, handoff->generation(), err);
        if (! host) { std::printf ("  host: %s\n", err.c_str()); return false; }
        mmrt::GraphSpec g;
        mmrt::TrackSpec k; k.id = "k"; k.gain = gK; k.pan = 0.0f;
        mmrt::TrackSpec a; a.id = "a"; a.gain = gA; a.pan = 0.0f;
        mmrt::TrackSpec s; s.id = "s"; s.gain = gS; s.pan = 0.0f;
        g.tracks = { k, a, s };
        mmsynth::OfflineSourceFeed::Track t { "a", 1 };
        t.outputs = { { "k", 1 }, { "s", 2 } };
        source = host->addPlugin (1, link, err, mmsynth::OfflineSourceFeed::outputsFor (t));
        if (! source) { std::printf ("  addPlugin: %s\n", err.c_str()); return false; }
        if (lockstep) source->setLockstep (300);
        g.tracks[1].instrument = source;
        if (! mmsynth::OfflineSourceFeed::attachOutputs (*host, source, t.outputs, g, err)) { std::printf ("  outputs: %s\n", err.c_str()); return false; }
        for (const auto& [id, v] : latency) ctl->setPluginLatency (id, v);
        err = ctl->setGraph (g);
        if (! err.empty()) { std::printf ("  setGraph: %s\n", err.c_str()); return false; }
        if (insertK != nullptr && engine.setPluginInsert (ctl->nodeOf ("k"), 0, insertK) != nullptr) { std::printf ("  insert refused\n"); return false; }
        if (! host->activate()) return false;
        ctl->play (0);
        return true;
    }
    void span (bool pace = true)
    {
        float bl[kFrames], br[kFrames];
        host->dispatch ((int) kFrames);
        engine.render (bl, br, (int) kFrames);
        l.insert (l.end(), bl, bl + kFrames); r.insert (r.end(), br, br + kFrames);
        at += kFrames;
        if (pace) Sleep (5);
    }
    void push (const std::vector<mmmidi::Event>& es) { CHECK (handoff->pushBatch (es.data(), es.size()), "pushBatch"); }
};

static bool all (const Rig& g, int64_t from, int64_t to, float v)
{
    for (int64_t i = from; i < to; ++i) if (g.l[(size_t) i] != v || g.r[(size_t) i] != v) return false;
    return true;
}

// Runs note cycles on a fresh rig over `slot`; returns how many of 3 cycles were sample-exact at level `v`.
static int cycles (mmph::HostedSlot& slot, Rig& g, float v, int64_t latency = kFrames)
{
    g.link->client.store (&slot.client, std::memory_order_release);
    for (int i = 0; i < 4; ++i) g.span(); // first published block has no answer yet; flushes any all-off
    int exact = 0;
    for (int cycle = 0; cycle < 3; ++cycle)
    {
        const int64_t b0 = g.at / kFrames;
        const uint32_t k = 37 + 40u * (uint32_t) cycle, k2 = 200 - 30u * (uint32_t) cycle;
        const int64_t on = (b0 + 2) * kFrames + k, off = (b0 + 6) * kFrames + k2;
        g.push ({ ev (on, true, g.ids++), ev (off, false, g.ids++) });
        for (int i = 0; i < 10 + (int) (latency / kFrames); ++i) g.span();
        const int64_t onOut = on + latency, offOut = off + latency;
        const bool ok = all (g, b0 * kFrames, onOut, 0.0f) && all (g, onOut, offOut, v) && all (g, offOut, g.at, 0.0f);
        std::printf ("  cycle %d: on @%lld -> out @%lld, off -> out @%lld, level %.4f: %s\n", cycle, (long long) on, (long long) onOut,
            (long long) offOut, (double) g.l[(size_t) onOut], ok ? "exact" : "NOT exact");
        if (ok) ++exact;
    }
    g.link->client.store (nullptr, std::memory_order_release);
    g.span();
    return exact;
}

static bool startSlot (mmph::HostedSlot& slot, const wchar_t* path, bool group = false)
{
    mmph::HostConfig c; c.channels = 6; c.blockFrames = kFrames; c.rate = 48000; c.instrument = true; c.maxMidi = 64;
    mmph::HostLaunch launch; launch.hostExe = exeDir() + L"\\mm-plugin-host.exe"; launch.pluginPath = path; launch.sandboxed = false; launch.memoryLimitMb = 1024;
    if (! slot.configure (c, launch)) return false;
    if (group) slot.joinGroup (std::make_shared<mmph::HostProcess> (launch)); // DAW-E6b shared host process (isolation mode)
    const auto s = slot.start();
    std::printf ("instrument host: %s %ls\n", mmph::hostStateName (s), slot.lastError.c_str());
    return s == mmph::HostState::Ready;
}

int wmain (int argc, wchar_t** argv)
{
    if (argc < 2 || argc > 4) { std::printf ("usage: mm-plugin-multiout-test <MirageStubMultiOut.vst3> [MirageStubInstrument.vst3 [MirageStubLatency.vst3]]\n"); return 2; }
    std::setvbuf (stdout, nullptr, _IONBF, 0); // progress survives a crash
    timeBeginPeriod (1);
    {
        mmph::HostedSlot slot;
        const bool ready = startSlot (slot, argv[1]);
        CHECK (ready, "multi-output stub host ready (6 channels)");
        if (! ready) return 1;
        Sleep (50); // the header is written before hostReady; read after start returned Ready
        const uint32_t outs = slot.client.channelCount() == 6 ? slot.outputsEnabled() : 0;
        std::printf ("host enabled outputs: %u\n", outs);
        CHECK (outs == 3, "host enabled all 3 output buses");
        std::printf ("plugin offers outputs: %u\n", slot.outputBusesOffered());
        CHECK (slot.outputBusesOffered() == 3, "plugin offers 3 output buses");

        // Rigs live on the heap: each holds a whole engine (several on the stack overflow it).
        auto run = [&] (const char* label, float a, float k, float s, int workers, float level)
        {
            std::printf ("%s\n", label);
            auto g = std::make_unique<Rig>();
            g->gA = a; g->gK = k; g->gS = s; g->workers = workers;
            CHECK (g->build(), "rig");
            CHECK (cycles (slot, *g, level) >= 2, label);
        };
        run ("all three tracks (k = bus 1 first in the graph, a = bus 0, s = bus 2): 0.875, sample-exact", 1, 1, 1, 0, 0.875f);
        run ("bus 0 only (track a): 0.125", 1, 0, 0, 0, 0.125f);
        run ("bus 1 only (track k): 0.25", 0, 1, 0, 0, 0.25f);
        run ("bus 2 only (track s): 0.5", 0, 0, 1, 0, 0.5f);
        run ("2 graph workers: same output 0.875", 1, 1, 1, 2, 0.875f);

        std::printf ("offline lockstep: zero latency, every bus exact\n");
        {
            auto op = std::make_unique<Rig>();
            Rig& o = *op; o.lockstep = true;
            CHECK (o.build(), "lockstep rig");
            o.link->client.store (&slot.client, std::memory_order_release);
            const int64_t on = 3 * kFrames + 11, off = 5 * kFrames + 200;
            o.push ({ ev (on, true, o.ids++, 70), ev (off, false, o.ids++, 70) });
            for (int i = 0; i < 8; ++i) o.span (false);
            CHECK (all (o, on, off, 0.875f) && all (o, off, o.at, 0.0f) && ! o.source->failed(), "lockstep: 0.875 exactly from the note's own sample");
            o.link->client.store (nullptr, std::memory_order_release);
        }

        if (argc == 4)
        {   // cp3 PDC: the latency stub (pure 512-sample delay, reported) as an insert on the Kick channel only. Own latency per
            // track as the service reports it: every bus carries the instrument slot's (one block); k adds its insert's.
            std::printf ("PDC: 512-sample latency insert on the Kick channel only: every bus still lines up at the master\n");
            mmph::HostedSlot fx;
            mmph::HostConfig hc; hc.channels = 2; hc.blockFrames = kFrames; hc.rate = 48000;
            mmph::HostLaunch hl; hl.hostExe = exeDir() + L"\\mm-plugin-host.exe"; hl.pluginPath = argv[3]; hl.sandboxed = false; hl.memoryLimitMb = 1024;
            const bool fxReady = fx.configure (hc, hl) && fx.start() == mmph::HostState::Ready;
            CHECK (fxReady, "latency stub host ready");
            if (fxReady)
            {
                Sleep (50);
                mmph::PluginInsert ins;
                ins.prepare (&fx.client, 2, kFrames);
                const int32_t inst = (int32_t) slot.client.latencySamples(), kLat = inst + (int32_t) ins.latencySamples() + fx.latency();
                auto g = std::make_unique<Rig>();
                g->latency = { { "a", inst }, { "s", inst }, { "k", kLat } };
                g->insertK = &ins;
                CHECK (g->build(), "pdc rig");
                std::printf ("  own latency a = s = %d, k = %d, pdc total %d\n", inst, kLat, g->ctl->pdcTotal());
                CHECK (kLat == 3 * (int32_t) kFrames + 512 && g->ctl->pdcTotal() == kLat, "total = instrument block + insert handoff + 512");
                CHECK (cycles (slot, *g, 0.875f, kLat) >= 2, "PDC: all three buses switch on/off on the same sample, late by the total");
                g->engine.setPluginInsert (g->ctl->nodeOf ("k"), 0, nullptr);
                g.reset();
                fx.stop();
            }
        }
        slot.stop();
    }
    {
        std::printf ("isolation mode: the instrument in a shared (group) host process: same routing\n");
        mmph::HostedSlot slot;
        const bool ready = startSlot (slot, argv[1], true);
        CHECK (ready && slot.inGroup(), "multi-output stub ready in a group host");
        if (ready)
        {
            Sleep (50);
            CHECK (slot.outputsEnabled() == 3 && slot.outputBusesOffered() == 3, "group host: 3 buses offered and enabled");
            auto g = std::make_unique<Rig>();
            CHECK (g->build(), "rig");
            CHECK (cycles (slot, *g, 0.875f) >= 2, "group host: every bus on its own track, sample-exact");
            g.reset();
            slot.stop();
        }
    }
    if (argc >= 3)
    {
        std::printf ("single-bus instrument in a 6-channel slot: main bus only, taps silent\n");
        mmph::HostedSlot slot;
        const bool ready = startSlot (slot, argv[2]);
        CHECK (ready, "single-bus stub host ready (6 channels requested)");
        if (ready)
        {
            Sleep (50);
            std::printf ("host enabled outputs (single-bus): %u\n", slot.outputsEnabled());
            CHECK (slot.outputsEnabled() == 1, "host reports 1 enabled output");
            CHECK (slot.outputBusesOffered() == 1, "single-bus plugin offers 1 output bus");
            auto g = std::make_unique<Rig>();
            CHECK (g->build(), "rig");
            CHECK (cycles (slot, *g, 0.25f) >= 2, "main bus plays 0.25, taps add nothing");
            g.reset();
            slot.stop();
        }
    }
    std::printf (gFailed ? "FAILED: %d check(s)\n" : "ALL PASSED\n", gFailed);
    return gFailed ? 1 : 0;
}
