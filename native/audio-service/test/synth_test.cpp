// Real JUCE DSP leaf, fixed clocks; deliberately not a production service/device test.
#include "../src/PolySynth.h"
#include "../src/PolySynthSource.h"
#include "../src/SourceHost.h"
#include "../src/RtEngine.h"
#include "../src/OfflineRender.h"
#include <cstdio>
#include <cstdlib>
#include <new>
#include <vector>
#include <cstring>
#include <chrono>
#include <cmath>
#include <algorithm>
#include <functional>
#ifdef _WIN32
#include <malloc.h>
#endif

static thread_local bool inRt = false;
static uint64_t allocations = 0, deallocations = 0;
void* operator new (size_t n) { if (inRt) ++allocations; if (auto p = std::malloc (n ? n : 1)) return p; throw std::bad_alloc(); }
void* operator new[] (size_t n) { return ::operator new (n); }
void operator delete (void* p) noexcept { if (inRt && p) ++deallocations; std::free (p); }
void operator delete[] (void* p) noexcept { ::operator delete (p); }
void operator delete (void* p, size_t) noexcept { ::operator delete (p); }
void operator delete[] (void* p, size_t) noexcept { ::operator delete (p); }
void* operator new (size_t n, std::align_val_t align)
{
    if (inRt) ++allocations;
#ifdef _WIN32
    if (auto p = _aligned_malloc (n ? n : 1, size_t (align))) return p;
#else
    const auto a = size_t (align); if (auto p = std::aligned_alloc (a, ((n ? n : 1) + a - 1) / a * a)) return p;
#endif
    throw std::bad_alloc();
}
void* operator new[] (size_t n, std::align_val_t a) { return ::operator new (n, a); }
void operator delete (void* p, std::align_val_t) noexcept
{
    if (inRt && p) ++deallocations;
#ifdef _WIN32
    _aligned_free (p);
#else
    std::free (p);
#endif
}
void operator delete[] (void* p, std::align_val_t a) noexcept { ::operator delete (p, a); }
void operator delete (void* p, size_t, std::align_val_t a) noexcept { ::operator delete (p, a); }
void operator delete[] (void* p, size_t, std::align_val_t a) noexcept { ::operator delete (p, a); }
struct Guard { Guard() { inRt = true; } ~Guard() { inRt = false; } };
static int failed = 0;
#define CHECK(c, m) do { if (! (c)) { ++failed; std::printf ("FAIL %s at line %d\n", m, __LINE__); } } while (0)
using mmmidi::Event;
using mmmidi::Kind;
using mmsynth::PolySynth;
using mmsynth::Parameters;
static Event event (int64_t sample, Kind kind, uint8_t number = 69, uint16_t value = 127, uint8_t channel = 0, uint32_t track = 47)
{ Event e; e.sample = sample; e.track = track; e.id = 1; e.kind = kind; e.channel = channel; e.number = number; e.value = value; e.generation = 1; return e; }
static Parameters flat() { Parameters p; p.attack = p.decay = p.release = 0; p.sustain = 1; p.filter = false; return p; }
struct Buffer { std::vector<float> l, r; explicit Buffer (int n) : l (size_t (n)), r (size_t (n)) {} };
static Buffer direct (const std::vector<Event>& events, int frames, const Parameters& p)
{
    PolySynth synth; CHECK (synth.prepare (47, 1, 48000, p), "direct prepare");
    Buffer b (frames); size_t next = 0; bool ok = true;
    { Guard g; for (int i = 0; i < frames; ++i) { while (next < events.size() && events[next].sample == i) ok = synth.apply (events[next++]) && ok; ok = synth.renderSamples (b.l.data() + i, b.r.data() + i, 1) && ok; } }
    CHECK (ok, "direct render/events"); return b;
}
static Buffer queued (const std::vector<Event>& events, int frames, int block, const Parameters& p)
{
    mmmidi::Handoff handoff; PolySynth synth;
    CHECK (synth.prepare (47, handoff.generation(), 48000, p), "queued prepare"); CHECK (handoff.pushBatch (events.data(), events.size()), "queued batch");
    Buffer b (frames); bool ok = true;
    { Guard g; for (int offset = 0; offset < frames; offset += block) ok = synth.renderTestBlock (handoff, b.l.data() + offset, b.r.data() + offset, std::min (block, frames - offset)) && ok; }
    CHECK (ok, "queued render/events"); CHECK (handoff.outputClock() == uint64_t (frames), "existing Handoff clock"); return b;
}
static double rms (const std::vector<float>& v, int begin, int end)
{ double sum = 0; for (int i = begin; i < end; ++i) sum += double (v[size_t (i)]) * v[size_t (i)]; return std::sqrt (sum / double (end - begin)); }
static int positiveCrossings (const std::vector<float>& v)
{ int n = 0; for (size_t i = 1; i < v.size(); ++i) if (v[i - 1] <= 0 && v[i] > 0) ++n; return n; }

#include "synth_graph_test.h"
#include "synth_source_test.h"
#include "source_host_test.h"
#include "live_sampler_test.h"

int main()
{
    testLiveSampler();
    testSynthGraph();
    testSynthSource();
    testSourceHost();
    {
        Parameters p; p.cutoff = 1500; p.lfoDepth = 0.8f; p.release = 0.01f;
        const std::vector<Event> schedule { event (0, Kind::Control, 1, 127), event (113, Kind::NoteOn), event (200, Kind::NoteOn), event (257, Kind::NoteOn, 72, 100, 1),
            event (511, Kind::PitchBend, 0, 16383), event (700, Kind::NoteOff), event (900, Kind::Control, 7, 80, 1), event (1000, Kind::Control, 64, 127),
            event (1701, Kind::NoteOff), event (2203, Kind::Control, 64, 0), event (2301, Kind::NoteOff, 72, 0, 1) };
        const auto reference = direct (schedule, 4097, p);
        for (int block : { 1, 64, 127, 256, 512, 2048, 4096 })
        {
            const auto b = queued (schedule, 4097, block, p);
            CHECK (std::memcmp (b.l.data(), reference.l.data(), b.l.size() * sizeof (float)) == 0, "bit-exact direct/Handoff block parity L");
            CHECK (std::memcmp (b.r.data(), reference.r.data(), b.r.size() * sizeof (float)) == 0, "bit-exact direct/Handoff block parity R");
        }
        CHECK (std::all_of (reference.l.begin(), reference.l.begin() + 113, [] (float x) { return x == 0; }), "silence before sample113");
        CHECK (reference.l[113] != 0, "note begins exactly at113");
        const auto boundary = queued ({event (256, Kind::NoteOn), event (512, Kind::AllNotesOff)}, 1024, 256, flat());
        CHECK (boundary.l[255] == 0 && boundary.l[256] != 0 && boundary.l[511] != 0 && boundary.l[512] == 0, "half-open block start/end ordering");
        std::puts ("PASS exact offsets and block/live-like adapter parity (not production live/offline)");
    }
    {
        auto p = flat();
        const auto a = direct ({event (0, Kind::NoteOn)}, 48000, p);
        const auto bent = direct ({event (0, Kind::PitchBend, 0, 16383), event (0, Kind::NoteOn)}, 48000, p);
        CHECK (std::abs (positiveCrossings (a.l) - 440) <= 1, "A4 measured440Hz");
        CHECK (std::abs (positiveCrossings (bent.l) - 440 * std::exp2 (8191.0 / 8192.0 * 2.0 / 12.0)) <= 1, "14bit bend measured frequency");
        p.attack = p.decay = p.release = 0.01f; p.sustain = 0.5f;
        const auto envelope = direct ({event (0, Kind::NoteOn), event (1440, Kind::NoteOff)}, 2048, p);
        for (const auto i : {119, 239, 359, 479, 599, 959, 1199, 1559, 1799})
        {
            const double expected = i < 480 ? (i + 1.0) / 480.0 : i < 960 ? 1.0 - (i + 1.0 - 480.0) / 960.0 : i < 1440 ? 0.5 : std::max (0.0, 0.5 - (i + 1.0 - 1440.0) / 960.0);
            const double observed = envelope.l[size_t (i)] / (double (p.gain) / 32.0 * std::cos (mmsynth::kTwoPi * 440.0 * i / 48000.0));
            CHECK (std::abs (observed - expected) < 0.0002, "known ADSR per-sample envelope");
        }
        CHECK (std::all_of (envelope.l.begin() + 1922, envelope.l.end(), [] (float x) { return x == 0; }), "release reaches exact silence");
        auto low = flat(); low.filter = true; low.cutoff = 200;
        const auto dry = direct ({event (0, Kind::NoteOn, 81)}, 10000, flat()), filtered = direct ({event (0, Kind::NoteOn, 81)}, 10000, low);
        CHECK (rms (filtered.l, 4096, 10000) < rms (dry.l, 4096, 10000) * 0.1, "JUCE filter attenuates880Hz above200Hz cutoff");
        auto lfo = flat(); lfo.lfoDepth = 1;
        const auto modulated = direct ({event (0, Kind::Control, 1, 127), event (0, Kind::NoteOn)}, 10000, lfo);
        CHECK (rms (modulated.l, 2280, 2520) > rms (modulated.l, 7080, 7320) * 20, "LFO/CC1 measured modulation");
        const auto volume = direct ({event (0, Kind::NoteOn), event (1000, Kind::Control, 7, 0)}, 2000, flat());
        const auto expression = direct ({event (0, Kind::NoteOn), event (1000, Kind::Control, 11, 0)}, 2000, flat());
        CHECK (std::memcmp (volume.l.data(),expression.l.data(),volume.l.size()*sizeof(float)) == 0, "CC7 and CC11 use identical per-sample smoothing");
        CHECK (volume.l[1000] != 0 && std::all_of (volume.l.begin()+1256,volume.l.end(),[] (float x) { return x == 0; }), "controller fade reaches zero after256samples");
        const auto reset = direct ({event (0,Kind::NoteOn),event (1000,Kind::Control,7,0),event (1500,Kind::Control,121,0)},2000,flat());
        CHECK (std::all_of (reset.l.begin()+1500,reset.l.end(),[] (float x) { return x == 0; }), "chosen CC121 subset retains channel volume");
        std::puts ("PASS frequency ADSR filter LFO fixtures");
    }
    {
        PolySynth synth; CHECK (synth.prepare (47, 1, 48000, flat()), "scope prepare"); bool ok = true;
        { Guard g;
            ok = synth.apply (event (0, Kind::NoteOn, 60)) && ok; ok = synth.apply (event (0, Kind::NoteOn, 60, 127, 1)) && ok;
            ok = synth.apply (event (0, Kind::Control, 64, 127)) && ok; ok = synth.apply (event (0, Kind::NoteOff, 60)) && ok;
            ok = synth.apply (event (0, Kind::NoteOff, 60, 0, 1)) && ok;
        }
        CHECK (ok && synth.activeVoices() == 1, "sustain is channel scoped");
        { Guard g; ok = synth.apply (event (0, Kind::Control, 64, 0, 1)); }
        CHECK (ok && synth.activeVoices() == 1, "foreign channel sustain cannot release held note");
        bool rejected = false; { Guard g; rejected = ! synth.apply (event (0, Kind::AllNotesOff, 0, 0, 0, 99)); }
        CHECK (rejected && synth.activeVoices() == 1 && synth.status().foreign == 1, "track isolated panic");
        auto stale = event (0, Kind::NoteOff, 60); stale.generation = 2;
        { Guard g; rejected = ! synth.apply (stale); }
        CHECK (rejected && synth.activeVoices() == 1 && synth.status().stale == 1, "stale-generation event refused");
        { Guard g; ok = synth.apply (event (0, Kind::Control, 121, 0)); }
        CHECK (ok && synth.activeVoices() == 0, "controller reset releases sustained note");
        { Guard g; ok = synth.apply (event (0, Kind::NoteOn)) && synth.apply (event (0, Kind::NoteOn)) && synth.apply (event (0, Kind::NoteOff)); }
        CHECK (ok && synth.activeVoices() == 1, "duplicate pitch FIFO noteoff");
        { Guard g; ok = synth.apply (event (0, Kind::NoteOn, 69, 0)); }
        CHECK (ok && synth.activeVoices() == 0, "velocity zero releases remaining duplicate");
        std::array<float,1> oneL {}, oneR {};
        { Guard g; ok = synth.apply (event (0,Kind::NoteOn,69,127)) && synth.apply (event (0,Kind::NoteOn,69,64)) && synth.apply (event (0,Kind::NoteOff)) && synth.renderSamples (oneL.data(),oneR.data(),1); }
        CHECK (ok && std::abs (oneL[0] - 0.25f / 32.0f * 64.0f / 127.0f) < 1e-7f, "unequal-velocity duplicate off releases oldest voice, not newest");
        { Guard g; ok = synth.apply (event (0,Kind::AllNotesOff)); } CHECK (ok, "clear duplicate fixture");
        { Guard g; ok = synth.apply (event (0, Kind::NoteOn)) && synth.apply (event (0, Kind::Control, 64, 127)) && synth.apply (event (0, Kind::Control, 123, 0)); }
        CHECK (ok && synth.activeVoices() == 1, "CC123 respects pedal");
        { Guard g; ok = synth.apply (event (0, Kind::Control, 120, 0)); }
        CHECK (ok && synth.activeVoices() == 0, "CC120 immediately silences channel");
        std::puts ("PASS track/channel isolation sustain reset duplicate notes panic");
    }
    {
        PolySynth synth; CHECK (synth.prepare (47, 1, 48000, flat()), "capacity prepare"); bool ok = true;
        { Guard g; for (int i = 0; i < 32; ++i) ok = synth.apply (event (0, Kind::NoteOn, uint8_t (40 + i))) && ok; }
        CHECK (ok && synth.activeVoices() == 32, "32 real voices");
        { Guard g; ok = synth.apply (event (0, Kind::NoteOn, 80)); }
        CHECK (! ok && synth.status().interrupted && synth.status().refusedNotes == 1 && synth.activeVoices() == 0, "exhaustion is explicit fail-closed interruption");
        { Guard g; ok = synth.apply (event (0, Kind::NoteOff, 40)) || synth.apply (event (0, Kind::NoteOn, 80)) || synth.apply (event (0, Kind::NoteOff, 80)); }
        CHECK (! ok && synth.activeVoices() == 0, "refused onset delayed off cannot release a newer voice; no implicit resume");
        CHECK (! synth.prepare (47, 1, 48000, flat()), "no reprepare revival");
        PolySynth unsupported; CHECK (unsupported.prepare (47, 1, 48000, flat()), "unsupported prepare");
        { Guard g; ok = unsupported.apply (event (0, Kind::Program)); }
        CHECK (! ok && unsupported.status().interrupted && unsupported.status().unsupported == 1, "unsupported mappings explicitly interrupt");
        std::puts ("PASS bounded voice refusal and unsupported events");
    }
    {
        mmmidi::Handoff h; PolySynth old;
        CHECK (old.prepare (47, h.generation(), 48000, flat()), "cancel prepare");
        const std::array<Event,2> e {event (0, Kind::NoteOn), event (100000, Kind::NoteOn, 70)};
        CHECK (h.pushBatch (e.data(), e.size()), "cancel initial batch");
        std::array<float,256> l {}, r {}; bool ok;
        { Guard g; ok = old.renderTestBlock (h, l.data(), r.data(), 256); } CHECK (ok && old.activeVoices() == 1, "voice active before cancel");
        const auto generation = h.cancel(); auto replacementEvent = event (256, Kind::NoteOn, 72);
        CHECK (h.pushBatch (&replacementEvent, 1), "new-generation event queued");
        { Guard g; ok = old.renderTestBlock (h, l.data(), r.data(), 256); }
        CHECK (! ok && old.status().cancelled && old.activeVoices() == 0 && h.outputClock() == 256, "priority cancel does not drain replacement queue/advance its clock");
        CHECK (std::all_of (l.begin(), l.end(), [] (float x) { return x == 0; }), "cancelled callback produces silence");
        PolySynth replacement; CHECK (replacement.prepare (47, generation, 48000, flat()), "explicit replacement prepare");
        { Guard g; ok = replacement.renderTestBlock (h, l.data(), r.data(), 256); }
        CHECK (ok && replacement.activeVoices() == 1 && l[0] != 0, "replacement owns retained new-generation event");
        mmmidi::Handoff empty; PolySynth active;
        CHECK (active.prepare (47,empty.generation(),48000,flat()), "empty queue cancel prepare");
        const auto on = event (0,Kind::NoteOn); CHECK (empty.pushBatch (&on,1), "empty queue onset");
        { Guard g; ok = active.renderTestBlock (empty,l.data(),r.data(),256); } CHECK (ok, "consume onset before empty cancel");
        empty.cancel();
        { Guard g; ok = active.renderTestBlock (empty,l.data(),r.data(),256); }
        CHECK (!ok && active.activeVoices() == 0 && active.status().cancelled && std::all_of (l.begin(),l.end(),[] (float x) { return x == 0; }), "generation cancel silences active voice even with empty event queue");
        std::puts ("PASS serialized cancellation before callback and replacement isolation");
    }
    {
        for (double rate : {44100.0,48000.0,88200.0,96000.0})
        {
            PolySynth synth; auto p = flat(); p.filter = true; p.cutoff = rate * 0.45; p.q = 1; p.lfoDepth = 1;
            CHECK (synth.prepare (47, 1, rate, p), "load prepare");
            std::array<float,4096> l {}, r {}; bool ok = true;
            { Guard g; for (int i = 0; i < 32; ++i) ok = synth.apply (event (0, Kind::NoteOn, 127)) && ok; ok = synth.apply (event (0, Kind::PitchBend, 0, 16383)) && ok; ok = synth.apply (event (0, Kind::Control, 1, 127)) && ok;
                for (int block = 0; block < 12; ++block) { ok = synth.renderSamples (l.data(),r.data(),4096) && ok; for (auto x : l) ok = ok && std::isfinite (x) && std::abs (x) < 1; } }
            CHECK (ok && synth.activeVoices() == 32, "32voice finite headroom at supported rates/filter/bend/LFO extremes");
        }
        PolySynth invalid; auto p = flat(); p.attack = std::numeric_limits<float>::quiet_NaN();
        CHECK (! invalid.prepare (47,1,48000,p), "NaN config refused"); CHECK (! invalid.prepare (47,1,8000,flat()), "unsupported rate refused"); CHECK (! invalid.prepare (0,1,48000,flat()), "missing track refused");
        CHECK (invalid.prepare (47,1,48000,flat()), "invalid prepare leaves object unprepared");
        std::array<float,2> l {7,7}, r {7,7};
        { Guard g; CHECK (! invalid.renderSamples (l.data(),r.data(),4097), "oversize callback refused"); }
        CHECK (l[0] == 7 && r[0] == 7, "invalid callback never writes beyond provided range");
        std::puts ("PASS bounded load finite headroom and validation");
    }
    CHECK (allocations == 0 && deallocations == 0, "callback allocation/deallocation guard");
    std::printf ("RT allocations=%llu deallocations=%llu\n", (unsigned long long) allocations, (unsigned long long) deallocations);
    std::printf ("%s (%d failures)\n", failed ? "FAILED" : "ALL PASSED", failed);
    return failed ? 1 : 0;
}
