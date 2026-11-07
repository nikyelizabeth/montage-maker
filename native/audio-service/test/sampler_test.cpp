// DAW-D10 cp3b: native sampler vs golden vectors generated from the TS oracle (sampler_golden.h). Plain C++17, no JUCE.
//   mm-sampler-test.exe   exit code 0 = all passed
#include "../src/SamplerSource.h"
#include "../src/SamplerOfflineFeed.h"
#include "sampler_golden.h"

#include <cstdio>
#include <cstdlib>

static int gFailed = 0;
#define CHECK(cond, msg) do { if (! (cond)) { std::printf ("  FAIL: %s (%s:%d)\n", msg, __FILE__, __LINE__); ++gFailed; } } while (0)

using namespace mmsampler;

static std::shared_ptr<mmrt::ClipBuf> makeBuf (mmrt::ClipStore& store, uint32_t handle, bool allPages)
{
    std::string e = store.load (handle, goldens::kSrcLen);
    CHECK (e.empty(), "load");
    std::vector<float> st ((size_t) goldens::kSrcLen * 2);
    for (int i = 0; i < goldens::kSrcLen; ++i) st[(size_t) i * 2] = st[(size_t) i * 2 + 1] = goldens::kSrc[i];
    // chunk 0 = pages 0..1, chunk 2048.. = the rest (partial last page is made audible by end())
    e = store.write (handle, 0, 2048, st.data());
    CHECK (e.empty(), "write 0");
    if (allPages)
    {
        e = store.write (handle, 2048, goldens::kSrcLen - 2048, st.data() + 2048 * 2);
        CHECK (e.empty(), "write 1");
    }
    e = store.end (handle, goldens::kSrcLen);
    CHECK (e.empty(), "end");
    return store.find (handle);
}

static void testGolden()
{
    mmrt::ClipStore store;
    auto buf = makeBuf (store, 1, true);
    for (int c = 0; c < goldens::kCases; ++c)
    {
        const auto& g = goldens::kCaseList[c];
        Params p;
        p.note = g.note; p.rootNote = g.rootNote; p.tuneCents = g.tune; p.sampleRate = g.sampleRate; p.outputRate = g.outputRate;
        p.startOffset = g.startOffset; p.gain = g.gain; p.attack = g.attack; p.decay = g.decay; p.sustain = g.sustain; p.release = g.release;
        Voice v;
        v.start (buf.get(), p);
        if (g.releaseAt >= 0) v.noteOff ((int) g.releaseAt);
        if (g.fadeAt >= 0) v.steal ((int) g.fadeAt, g.fadeFrames);
        std::vector<float> out ((size_t) goldens::kFrames, 0.0f);
        std::atomic<uint32_t> underruns { 0 };
        int done = 0;
        const int sizes[] = { 97, 128, 1, 200 }; // uneven blocks: result must not depend on block size
        for (int k = 0; done < goldens::kFrames; ++k)
        {
            const int n = std::min (sizes[k % 4], goldens::kFrames - done);
            if (v.isActive()) v.render (out.data() + done, n, underruns);
            done += n;
        }
        const bool unity = std::string (g.name) == "unity";
        double worst = 0;
        for (int i = 0; i < goldens::kFrames; ++i)
        {
            if (unity) { if (out[(size_t) i] != g.out[i]) { CHECK (false, "unity not bit-exact"); break; } }
            else worst = std::max (worst, (double) std::fabs (out[(size_t) i] - g.out[i]));
        }
        if (! unity && worst > 1e-5) { std::printf ("  case %s worst %.3g\n", g.name, worst); CHECK (false, "golden mismatch > 1e-5"); }
        CHECK (v.isActive() != g.ended, "ended flag differs from oracle");
        CHECK (underruns.load() == 0, "no underrun with all pages resident");
        std::printf ("  golden %-14s ok (worst %.2g)\n", g.name, worst);
    }
}

static void testUnderrun()
{
    mmrt::ClipStore store;
    auto buf = makeBuf (store, 2, false); // pages 0,1 ready; tail page ready only through end() (made audible), then drop page 1
    store.drop (2, 1024, 1024);
    Params p;
    Voice v;
    v.start (buf.get(), p);
    std::vector<float> out (1500, 0.0f);
    std::atomic<uint32_t> underruns { 0 };
    v.render (out.data(), 1500, underruns);
    CHECK (underruns.load() == 1, "one underrun counted for the missing page");
    CHECK (out[100] == goldens::kSrc[100], "ready page plays");
    CHECK (out[1100] == 0.0f && out[1400] == 0.0f, "missing page is silent");
    CHECK (v.isActive(), "voice survives an underrun");
}

static void testSource()
{
    mmrt::ClipStore store;
    auto buf = makeBuf (store, 3, true);
    std::string err;
    Params p;
    // note at 100 held to 150 (release 0 => hard stop at 150); second note at 300 held to the end
    std::vector<Note> notes { { 100, 150, 60, 1.0 }, { 300, -1, 60, 1.0 } };
    auto s = SamplerSource::create (1, 48000.0, buf, p, notes, 4, err);
    CHECK (s != nullptr && err.empty(), "create");
    std::vector<float> out (512);
    mmrt::MonoSourceContext ctx;
    ctx.playing = true; ctx.timelineSample = 0; ctx.sampleRate = 48000.0;
    CHECK (s->renderMono (out.data(), 512, ctx), "render");
    CHECK (out[99] == 0.0f && out[100] == goldens::kSrc[0] && out[149] == goldens::kSrc[49], "first note starts and plays at the right sample");
    CHECK (out[150] == 0.0f && out[299] == 0.0f, "note-off with zero release ends the voice");
    CHECK (out[300] == goldens::kSrc[0] && out[400] == goldens::kSrc[100], "second note");
    // not playing: silence, voices ended
    ctx.playing = false;
    CHECK (s->renderMono (out.data(), 64, ctx) && out[0] == 0.0f && s->activeVoices() == 0, "stopped transport silences");
    // seek: notes before the position are not chased
    ctx.playing = true; ctx.timelineSample = 200;
    CHECK (s->renderMono (out.data(), 200, ctx), "render after seek");
    CHECK (out[0] == 0.0f && out[99] == 0.0f && out[100] == goldens::kSrc[0], "seek skips earlier notes, plays later ones");
    // rejects
    auto bad = SamplerSource::create (0, 48000.0, buf, p, notes, 4, err);
    CHECK (! bad && ! err.empty(), "owner 0 refused");
    std::vector<Note> unsorted { { 10, -1, 60, 1.0 }, { 5, -1, 60, 1.0 } };
    CHECK (! SamplerSource::create (1, 48000.0, buf, p, unsorted, 4, err), "unsorted notes refused");
    CHECK (! SamplerSource::create (1, 48000.0, buf, p, notes, 0, err), "zero voices refused");
    CHECK (! SamplerSource::create (1, 48000.0, nullptr, p, notes, 4, err), "no sample refused");
}

static void testSteal()
{
    mmrt::ClipStore store;
    auto buf = makeBuf (store, 4, true);
    std::string err;
    std::vector<Note> notes { { 0, -1, 60, 1.0 }, { 200, -1, 64, 1.0 } };
    auto s = SamplerSource::create (1, 48000.0, buf, Params {}, notes, 1, err);
    std::vector<float> out (400);
    mmrt::MonoSourceContext ctx;
    ctx.playing = true; ctx.sampleRate = 48000.0;
    CHECK (s->renderMono (out.data(), 400, ctx), "render");
    CHECK (s->activeVoices() == 1, "pool of one never exceeds one primary voice");
    // At sample 200 the old voice fades 1 -> 0 over 64 frames and the new one starts: the sum at 200 is old(200) + new(0).
    const double expect200 = (double) goldens::kSrc[200] + goldens::kSrc[0];
    CHECK (std::fabs (out[200] - expect200) < 1e-5, "steal frame = old voice full level + new voice start");
    // 64 frames later the fade has completed: the old voice contributes nothing, so only the new voice (pitch +4) is left.
    const double ratio = std::pow (2.0, 4.0 / 12.0);
    const double pos = 100 * ratio; // new voice frame 100 == timeline 300
    const int i0 = (int) pos;
    const double want = goldens::kSrc[i0] + (goldens::kSrc[i0 + 1] - goldens::kSrc[i0]) * (pos - i0);
    CHECK (std::fabs (out[300] - want) < 1e-5, "after the fade only the new voice sounds");
}

static void testWipe()
{
    mmrt::ClipStore store;
    auto buf = makeBuf (store, 5, true);
    bool any = false;
    for (float f : buf->data) any = any || f != 0.0f;
    CHECK (any, "fixture has audio");
    buf->wipe();
    bool zero = true;
    for (float f : buf->data) zero = zero && f == 0.0f;
    CHECK (zero, "wipe zero-fills decoded audio");
}

static void testBudget()
{
    SamplerBudget b;
    CHECK (! b.reserve (0).empty(), "empty refused");
    CHECK (b.reserve (SamplerBudget::kCapFrames / 2).empty(), "half fits");
    CHECK (b.reserve (SamplerBudget::kCapFrames / 2).empty(), "second half fits exactly");
    CHECK (b.reserve (1) == "sampler memory limit reached", "over cap refused with message");
    CHECK (b.used() == SamplerBudget::kCapFrames, "refusal does not change total");
    b.release (SamplerBudget::kCapFrames / 2);
    CHECK (b.reserve (10).empty(), "release frees room");
    b.release (SamplerBudget::kCapFrames * 4);
    CHECK (b.used() == 0, "release clamps at zero");
    CHECK (SamplerBudget::kCapFrames * 4 == mmrt::kMaxStoreFrames, "cap is a quarter of the clip store");
}

static void testOfflineMissingPage()
{   // Offline render must treat a missing page as an error, not silence: the source exposes the counter to check.
    mmrt::ClipStore store;
    auto buf = makeBuf (store, 7, true);
    store.drop (7, 1024, 1024); // page 1 missing
    std::string error;
    Params p;
    auto src = SamplerSource::create (1, 48000.0, buf, p, std::vector<Note> { { 0, -1, 60, 1.0 } }, 4, error);
    CHECK (src != nullptr, "create");
    if (! src) return;
    std::vector<float> out (mmrt::kMaxBlock);
    mmrt::MonoSourceContext ctx;
    ctx.playing = true; ctx.sampleRate = 48000.0;
    for (int64_t at = 0; at < goldens::kSrcLen; at += 256) { ctx.timelineSample = at; src->renderMono (out.data(), 256, ctx); }
    CHECK (src->underrunCount() > 0, "unwritten pages are counted so offline export can fail");
}

static void testOfflineFeed()
{   // Real OfflineRender: complete sample renders audio and succeeds; a missing page fails the render (no silent hole).
    mmrt::GraphSpec graph;
    mmrt::TrackSpec t; t.id = "inst"; graph.tracks.push_back (t);
    mmrt::OfflineSpec o; o.sampleRate = 48000; o.length = goldens::kSrcLen; o.bitDepth = 32;
    const auto run = [&] (uint32_t handle, bool dropPage, bool& failed, double& peak, std::string& err)
    {
        mmrt::ClipStore store;
        auto buf = makeBuf (store, handle, true);
        if (dropPage) store.drop (handle, 1024, 1024);
        mmrt::OfflineRender r;
        err = r.begin (graph, nullptr, o, std::make_unique<SamplerOfflineFeed> ("inst", buf, Params {}, std::vector<Note> { { 0, -1, 60, 1.0 } }, 4));
        if (! err.empty()) return;
        std::vector<uint8_t> pcm;
        while (! r.done() && ! r.feedFailed()) if (r.pull (512, pcm) == 0) break;
        failed = r.feedFailed();
        peak = r.peakLevel();
        r.end();
    };
    bool failed = true; double peak = 0; std::string err;
    run (8, false, failed, peak, err);
    CHECK (err.empty() && ! failed && peak > 0.0, "complete sample renders offline with audio");
    failed = false; peak = 0;
    run (9, true, failed, peak, err);
    CHECK (err.empty() && failed, "missing page fails the offline render");
    mmrt::OfflineRender bad; mmrt::OfflineSpec o2 = o;
    CHECK (! bad.begin (graph, nullptr, o2, std::make_unique<SamplerOfflineFeed> ("nope", nullptr, Params {}, std::vector<Note> {}, 4)).empty(), "unknown track / no sample refused");
}

int main()
{
    std::printf ("sampler golden\n"); testGolden();
    std::printf ("sampler underrun\n"); testUnderrun();
    std::printf ("sampler source\n"); testSource();
    std::printf ("sampler steal\n"); testSteal();
    std::printf ("clipbuf wipe\n"); testWipe();
    std::printf ("sampler budget\n"); testBudget();
    std::printf ("sampler missing page\n"); testOfflineMissingPage();
    std::printf ("sampler offline feed\n"); testOfflineFeed();
    std::printf (gFailed == 0 ? "ALL PASSED\n" : "%d FAILED\n", gFailed);
    return gFailed == 0 ? 0 : 1;
}
