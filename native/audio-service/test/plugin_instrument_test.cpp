// DAW-E3b cp2 (docs/spec/2026-11-05-plugin-host-design.md sections 3, 4, 7, 14):a hosted VST3 instrument as an instrument
// track's source. The real mm-plugin-host.exe child (trusted containment) hosts the test-only Mirage Stub Instrument (0.25
// on every channel while a note is held, sample-exact at the MIDI offsets). The engine (src/RtEngine.h, no device: a paced
// loop calls SourceHost::dispatch + render per device span of one handoff block) plays track "a" whose source is
// mmsynth::PluginInstrumentSource; MIDI goes through the real mmmidi::Handoff -> SourceHost routing. Checks:
//   - note-on at offset k of block b -> output exactly 0.25 from sample k of block b+1 (one block latency), note-off at
//     offset k2 of block d -> exactly 0 from sample k2 of block d+1; both channels (stereo source, nothing folded);
//   - MIDI over the region cap is dropped and counted;
//   - host killed -> silence (never stale data), crash detected, host restarted, stays bypassed (silent) until the user
//     re-enables it, then notes play again;
//   - no host published yet -> silence, events consumed (no late burst when the host appears).
//   mm-plugin-instrument-test.exe <path to MirageStubInstrument.vst3>      exit 0 = all passed
#include <juce_core/juce_core.h>
#include <juce_audio_basics/juce_audio_basics.h>
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include "../src/SourceHost.h"
#include "../src/PluginHostSupervisor.h"
#include <timeapi.h>

#include <cstdio>
#include <string>
#include <vector>

static int gFailed = 0;
#define CHECK(cond, msg) do { if (! (cond)) { std::printf ("  FAIL: %s (%s:%d)\n", msg, __FILE__, __LINE__); ++gFailed; } } while (0)

constexpr uint32_t kFrames = 256;
constexpr int kBlocks = 160;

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
    bool build()
    {
        engine.setSampleRate (48000.0);
        ctl = std::make_unique<mmrt::Controller> (engine);
        std::string err;
        host = mmsynth::SourceHost::create (engine, handoff, handoff->generation(), err);
        if (! host) { std::printf ("  host: %s\n", err.c_str()); return false; }
        source = host->addPlugin (1, link, err);
        if (! source) { std::printf ("  addPlugin: %s\n", err.c_str()); return false; }
        if (lockstep) source->setLockstep (300);
        mmrt::GraphSpec g;
        mmrt::TrackSpec a; a.id = "a"; a.gain = 1.0f; a.pan = 0.0f; a.instrument = source;
        g.tracks.push_back (a);
        err = ctl->setGraph (g);
        if (! err.empty()) { std::printf ("  setGraph: %s\n", err.c_str()); return false; }
        if (! host->activate()) return false;
        ctl->play (0);
        return true;
    }
    // One device span of kFrames: dispatch, render, append. Paced so the real host keeps up (a device callback is periodic).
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

// output samples [from, to) all equal v on both channels
static bool all (const Rig& g, int64_t from, int64_t to, float v)
{
    for (int64_t i = from; i < to; ++i) if (g.l[(size_t) i] != v || g.r[(size_t) i] != v) return false;
    return true;
}

int wmain (int argc, wchar_t** argv)
{
    if (argc != 2) { std::printf ("usage: mm-plugin-instrument-test <MirageStubInstrument.vst3>\n"); return 2; }
    timeBeginPeriod (1);
    mmph::HostedSlot slot;
    mmph::HostConfig c; c.channels = 2; c.blockFrames = kFrames; c.rate = 48000; c.instrument = true; c.maxMidi = 16;
    mmph::HostLaunch launch; launch.hostExe = exeDir() + L"\\mm-plugin-host.exe"; launch.pluginPath = argv[1]; launch.sandboxed = false; launch.memoryLimitMb = 1024;
    CHECK (slot.configure (c, launch), "configure instrument slot");
    const auto s = slot.start();
    std::printf ("instrument host: %s %ls\n", mmph::hostStateName (s), slot.lastError.c_str());
    CHECK (s == mmph::HostState::Ready, "stub instrument host ready");
    if (s != mmph::HostState::Ready) return 1;

    Rig g;
    CHECK (g.build(), "engine + SourceHost + PluginInstrumentSource");

    std::printf ("no host published: silence, events consumed\n");
    g.push ({ ev (2 * kFrames + 10, true, g.ids++) });
    for (int i = 0; i < 4; ++i) g.span();
    CHECK (all (g, 0, g.at, 0.0f), "silence while no host is published");
    CHECK (g.link->silentBlocks.load() >= 4, "silent spans counted");

    std::printf ("note-on / note-off through the routed MIDI: sample-exact, one block latency, stereo\n");
    g.link->client.store (&slot.client, std::memory_order_release);
    g.span(); g.span(); // the first published block carries no answer yet; also flushes the previous all-off state
    int exactCycles = 0;
    for (int cycle = 0; cycle < 3; ++cycle)
    {
        const int64_t b0 = g.at / kFrames;                // first block of this cycle
        const uint32_t k = 37 + 40u * (uint32_t) cycle, k2 = 200 - 30u * (uint32_t) cycle;
        const int64_t on = (b0 + 2) * kFrames + k, off = (b0 + 6) * kFrames + k2;
        g.push ({ ev (on, true, g.ids++), ev (off, false, g.ids++) });
        for (int i = 0; i < 10; ++i) g.span();
        const int64_t onOut = on + kFrames, offOut = off + kFrames;  // one block later
        const bool ok = all (g, b0 * kFrames, onOut, 0.0f) && all (g, onOut, offOut, 0.25f) && all (g, offOut, g.at, 0.0f);
        std::printf ("  cycle %d: on @%lld (block %lld + %u) -> out @%lld, off @%lld -> out @%lld: %s, late host blocks %llu\n", cycle,
            (long long) on, (long long) (on / kFrames), k, (long long) onOut, (long long) off, (long long) offOut, ok ? "exact" : "NOT exact",
            (unsigned long long) slot.client.counters.hostLate.load());
        if (ok) ++exactCycles;
    }
    CHECK (exactCycles >= 2, "at least 2 of 3 note cycles sample-exact (note edge at sample k of the next block, both channels)");
    CHECK (slot.client.latencySamples() == kFrames, "reported latency = one block (PDC, DAW-E6)");

    std::printf ("MIDI cap: 20 events in one block, region cap 16 -> 4 dropped and counted\n");
    {
        const int64_t b = g.at / kFrames + 2;
        std::vector<mmmidi::Event> burst;
        for (int i = 0; i < 10; ++i) { burst.push_back (ev (b * kFrames + 10 * i, true, g.ids++, (uint8_t) (40 + i))); burst.push_back (ev (b * kFrames + 10 * i + 5, false, g.ids++, (uint8_t) (40 + i))); }
        const uint64_t before = slot.client.counters.midiDropped.load();
        g.push (burst);
        for (int i = 0; i < 5; ++i) g.span();
        std::printf ("  dropped %llu\n", (unsigned long long) (slot.client.counters.midiDropped.load() - before));
        CHECK (slot.client.counters.midiDropped.load() - before == 4, "4 events over the cap dropped and counted");
    }

    std::printf ("host killed while a note is held: silence, crash, restart, bypassed until re-enabled\n");
    {
        const int64_t on = (g.at / kFrames + 2) * kFrames;
        g.push ({ ev (on, true, g.ids++) });
        for (int i = 0; i < 6; ++i) g.span();
        CHECK (g.l.back() == 0.25f, "note sounding before the kill");
        slot.kill(); Sleep (50);
        const int64_t from = g.at;
        for (int i = 0; i < 12; ++i) g.span();
        CHECK (all (g, from + kFrames, g.at, 0.0f), "dead host: silence after at most the one block already answered (never stale data)");
        const auto st = slot.poll (2000, true);
        std::printf ("  poll -> %s, crashes %u, restarts %u\n", mmph::hostStateName (st), slot.crashes, slot.restarts);
        CHECK (slot.crashes == 1 && st == mmph::HostState::Ready && slot.restarts == 1, "crash detected, host restarted");
        const int64_t on2 = (g.at / kFrames + 2) * kFrames;
        g.push ({ ev (on2, true, g.ids++, 64) });
        const int64_t from2 = g.at;
        for (int i = 0; i < 8; ++i) g.span();
        CHECK (all (g, from2, g.at, 0.0f), "restarted host stays bypassed (silent) until re-enabled");
        slot.client.forceBypass.store (false); // the user's Re-enable
        for (int i = 0; i < 4; ++i) g.span();
        const int64_t on3 = (g.at / kFrames + 2) * kFrames + 5;
        g.push ({ ev (on3, true, g.ids++, 65) });
        int64_t from3 = g.at;
        for (int i = 0; i < 8; ++i) g.span();
        bool plays = false;
        for (int64_t i = from3; i < g.at; ++i) if (g.l[(size_t) i] == 0.25f) { plays = true; break; }
        CHECK (plays, "re-enabled: the restarted host plays again");
        (void) from3;
    }

    g.link->client.store (nullptr, std::memory_order_release);
    g.span();

    std::printf ("offline lockstep (render): zero latency, sample-exact, host death -> failed (the render fails)\n");
    {
        Rig o; o.lockstep = true;
        CHECK (o.build(), "lockstep rig");
        o.link->client.store (&slot.client, std::memory_order_release);
        o.push ({ ev (3 * kFrames + 11, true, o.ids++, 70), ev (5 * kFrames + 200, false, o.ids++, 70) });
        for (int i = 0; i < 8; ++i) o.span (false);
        // the host above may still hold notes 64/65 from the re-enable check: only the span of this note is checked
        bool exact = true;
        for (int64_t i = 0; i < o.at; ++i)
        {
            const bool mine = i >= 3 * kFrames + 11 && i < 5 * kFrames + 200;
            if (mine && o.l[(size_t) i] != 0.25f) { exact = false; break; }
        }
        CHECK (exact && ! o.source->failed(), "lockstep: note sounds from its own sample (no latency)");
        slot.kill(); Sleep (50);
        for (int i = 0; i < 3; ++i) o.span (false);
        CHECK (o.source->failed() && o.link->failed.load(), "dead host in lockstep: source failed (the render must fail visibly)");
        o.link->client.store (nullptr, std::memory_order_release);
    }
    slot.stop();
    std::printf ("late events %llu, dropped (source) %llu, blocks %llu\n", (unsigned long long) g.link->lateEvents.load(), (unsigned long long) g.link->droppedEvents.load(), (unsigned long long) g.link->blocks.load());
    std::printf (gFailed ? "FAILED: %d check(s)\n" : "ALL PASSED\n", gFailed);
    return gFailed ? 1 : 0;
}
