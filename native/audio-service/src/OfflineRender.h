// Deterministic offline render (DAW-B8). Header only, no JUCE and no device: it drives a private mmrt::Engine, the same class the
// device callback drives in real time, over the current graph and the shared ClipStore. Because it uses its own Engine instance,
// a render never disturbs playback, and the same graph always gives the same floats (no clock, no thread, fixed dither seed).
//
// Output format (documented in docs/DAW-AUDIO-SERVICE.md): interleaved little-endian PCM, `channels` per frame (2 today).
//   bitDepth 32: IEEE float32, the engine's samples unchanged (no clipping, no dither).
//   bitDepth 24 / 16: v = x * 2^(bits-1); TPDF dither adds (u1 + u2 - 1) LSB (triangular, +-1 LSB) before rounding; q = floor(v + 0.5);
//                     clamped to [-2^(bits-1), 2^(bits-1) - 1]. Dither is allowed for 16 and 24 bit, never for float.
//   The dither generator is xorshift32 seeded from `seed` (0 is replaced by 0x9E3779B9), one draw per u, two per sample, in the
//   order left, right, frame by frame, so the stream does not depend on how the render is cut into pulls.
// `floatHash` is FNV-1a over the float bits of the mix (left then right, per frame) before quantising: tests compare it with the
// same hash of the real-time path's captured output.
#pragma once

#include "RtEngine.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <memory>
#include <string>
#include <vector>

namespace mmrt
{
struct OfflineSpec
{
    int sampleRate = 48000;
    int64_t start = 0;
    int64_t length = 0;
    int bitDepth = 24;
    bool tpdf = false;
    uint32_t seed = 0;
};

// DAW-D8c checkpoint 6: optional instrument feed for an offline render (the planned in-service instrument export
// path, Manager decision 2). The feed lives and dies with ONE render: it builds its sources on the render's own
// private Engine (never shared with the live Engine), and is dispatched exactly once per rendered chunk, before
// that chunk is rendered, with the same chunk limit (kMaxBlock) the device callback uses.
class OfflineFeed
{
public:
    virtual ~OfflineFeed() = default;
    // Control side, before the graph is published: add instrument sources to `graph` (built on `engine`). "" on success.
    virtual std::string attach (Engine& engine, GraphSpec& graph) = 0;
    // Once per chunk of `frames` (<= kMaxBlock) before engine render. false = the feed failed; the render stops.
    virtual bool before (int frames) = 0;
    // Once per chunk right after engine render (DAW-D10): false = the chunk is discarded and the render fails
    // (e.g. a sampler page was not ready: an offline export must never silently contain a hole).
    virtual bool after() { return true; }
};

class OfflineRender
{
public:
    static constexpr int kChannels = 2;
    static constexpr int kPullFrames = 4096; // 4096 * 2 * 4 bytes = 32 KiB, 43.7 KiB as base64: fits one JSON frame

    ~OfflineRender() { end(); } // engine first, then the plugin runners it referenced

    // "" on success, otherwise the reason. `spec` is the graph exactly as the real-time engine has it.
    // `feed` (optional) supplies instrument sources and per-chunk MIDI; a feed render uses a source-capable private Engine.
    std::string begin (const GraphSpec& graph, ClipStore* store, const OfflineSpec& o, std::unique_ptr<OfflineFeed> newFeed = nullptr)
    {
        if (o.length < 1 || o.start < 0 || o.start > kMaxSample || o.length > kMaxSample) return "render range out of range";
        if (o.bitDepth != 16 && o.bitDepth != 24 && o.bitDepth != 32) return "unsupported bit depth";
        if (o.tpdf && o.bitDepth == 32) return "dither does not apply to 32-bit float";
        end();
        eng = std::make_unique<Engine> (newFeed != nullptr);
        ctl = std::make_unique<Controller> (*eng);
        ctl->store = store;
        eng->setSampleRate ((double) o.sampleRate);
        auto withSources = graph;
        std::string e;
        if (newFeed) { feed = std::move (newFeed); e = feed->attach (*eng, withSources); }
        if (e.empty()) e = ctl->setGraph (withSources);
        if (e.empty()) e = ctl->locate (o.start);
        if (e.empty()) e = ctl->play();
        if (! e.empty()) { end(); return e; }
        failed = false;
        spec = o;
        rendered = 0;
        hash = 1469598103934665603ull;
        peak = 0.0;
        rng = o.seed != 0 ? o.seed : 0x9E3779B9u;
        bufL.assign ((size_t) kPullFrames, 0.0f);
        bufR.assign ((size_t) kPullFrames, 0.0f);
        return {};
    }

    // DAW-E3a2 cp4: keeps an object alive for the render (a plugin slot runner); destroyed in end() after the engine.
    void hold (std::shared_ptr<void> owner) { if (owner) held.push_back (std::move (owner)); }
    // Control side, between begin() and the first pull: puts a lockstep plugin insert on `track`'s chain. "" on success.
    std::string attachPlugin (const std::string& track, int slot, mmph::PluginInsert* p)
    {
        if (eng == nullptr || ctl == nullptr || p == nullptr) return "no render is running";
        const int node = ctl->nodeOf (track);
        if (node < 0) return "unknown track";
        if (eng->setPluginInsert (node, slot, p) == p) return "plugin slot refused";
        plugins.push_back ({ track, slot, p });
        return {};
    }
    // DAW-E6-2 cp1: hosted plugin latency of `track` (the plugin's own reported latency; lockstep adds no handoff latency).
    // Summed per track; applied before the first pull through the same PDC planner the live engine uses. Control side.
    void addPluginLatency (const std::string& track, int32_t samples)
    {
        if (samples <= 0 || primed) return;
        for (auto& [t, v] : pluginLatency)
            if (t == track) { v += samples; return; }
        pluginLatency.emplace_back (track, samples);
    }
    // DAW-E7c: the live automation, copied into the render's own controller right after begin() (re-resolved at every
    // re-publish, e.g. the PDC plan in prime()). Same engine code as playback, so the lanes play identically. "" on success.
    std::string setAutomation (const AutomationSpec& s)
    {
        if (eng == nullptr || ctl == nullptr) return "no render is running";
        return ctl->setAutomation (s);
    }
    // Samples the master is late by after compensation (rendered and dropped before the first delivered frame).
    int32_t pdcTotal() const { return ctl != nullptr ? ctl->pdcTotal() : 0; }
    // Why the render failed ("" = no failure, or a feed failure that Main words itself).
    const std::string& failure() const { return failReason; }

    bool active() const { return eng != nullptr; }
    bool done() const { return eng != nullptr && rendered >= spec.length; }
    int64_t renderedFrames() const { return rendered; }
    int64_t totalFrames() const { return spec.length; }
    int bytesPerFrame() const { return kChannels * (spec.bitDepth / 8); }
    double peakLevel() const { return peak; }
    uint64_t floatHash() const { return hash; }
    uint64_t missingFrames() const { return eng != nullptr ? eng->stats().missingFrames : 0; }

    // Renders up to `maxFrames` more frames (at most kPullFrames) and appends their PCM bytes to `out`. Returns the frames made.
    int64_t pull (int64_t maxFrames, std::vector<uint8_t>& out)
    {
        if (eng == nullptr) return 0;
        const int n = (int) std::min<int64_t> ({ maxFrames, (int64_t) kPullFrames, spec.length - rendered });
        if (n < 1 || failed) return 0;
        if (! primed && ! prime()) return 0;
        if (! renderChunk (n)) return 0;
        const size_t base = out.size();
        out.resize (base + (size_t) n * (size_t) bytesPerFrame());
        uint8_t* p = out.data() + base;
        for (int i = 0; i < n; ++i)
        {
            const float l = bufL[(size_t) i], r = bufR[(size_t) i];
            mixHash (l);
            mixHash (r);
            peak = std::max ({ peak, (double) std::fabs (l), (double) std::fabs (r) });
            p = put (p, l);
            p = put (p, r);
        }
        rendered += n;
        ctl->reclaim();
        return n;
    }

    bool feedFailed() const { return failed; }

    void end()
    {
        feed.reset(); // sources reference the Engine: destroy before it
        ctl.reset();
        eng.reset();
        plugins.clear();
        held.clear(); // plugin runners: the engine that called their inserts is gone
        failReason.clear();
        pluginLatency.clear();
        primed = false;
        droppedFrames = 0;
    }

    // Frames rendered before the first delivered one (PDC total + master chain look-ahead: the whole mix's output latency).
    int64_t preRollFrames() const { return droppedFrames; }

private:
    std::unique_ptr<Engine> eng;
    std::unique_ptr<Controller> ctl; // declared after eng, destroyed first
    std::unique_ptr<OfflineFeed> feed; // declared last, destroyed first
    struct AttachedPlugin { std::string track; int slot; mmph::PluginInsert* insert; };
    std::vector<AttachedPlugin> plugins;
    std::vector<std::shared_ptr<void>> held;
    std::string failReason;
    std::vector<std::pair<std::string, int32_t>> pluginLatency;
    bool primed = false;
    int64_t droppedFrames = 0;
    bool failed = false;

    // One engine chunk (<= kPullFrames) into bufL/bufR with the feed and plugin failure checks. false = the render failed.
    bool renderChunk (int n)
    {
        if (feed && ! feed->before (n)) { failed = true; return false; }
        eng->render (bufL.data(), bufR.data(), n);
        if (feed && ! feed->after()) { failed = true; return false; }
        for (const auto& pl : plugins)
            if (pl.insert->failed())
            {
                // Design section 12: a host crash/hang fails the export visibly; the chunk is discarded (never a dry hole).
                failed = true;
                failReason = "plugin failed: " + pl.track + " slot " + std::to_string (pl.slot) + " (no answer)";
                return false;
            }
        return true;
    }

    // DAW-E6-2 cp1: before the first delivered frame, the hosted plugin latency goes into the same PDC plan as live playback
    // (re-published with a cut: nothing was rendered yet, so no crossfade), then the master's total latency is rendered and
    // dropped. The export therefore starts exactly at `spec.start` with every path aligned, and equals the live output after
    // the reported total latency (live keeps the delay and reports it through getPdc for video sync). This replaces the
    // per-slot "pre-roll the chain" idea of design section 14.
    bool prime()
    {
        primed = true;
        for (const auto& [track, v] : pluginLatency)
        {
            const auto e = ctl->setPluginLatency (track, v, true);
            if (! e.empty()) { failed = true; failReason = e; return false; }
        }
        // 3589aa: plus the master chain's look-ahead (a master limiter delays the whole mix; PDC only aligns the tracks), so
        // the export's first frame is the timeline's `spec.start` sample.
        droppedFrames = ctl->outputLatency();
        for (int64_t left = droppedFrames; left > 0;)
        {
            const int n = (int) std::min<int64_t> (left, (int64_t) kPullFrames);
            if (! renderChunk (n)) return false;
            left -= n;
            ctl->reclaim();
        }
        return true;
    }
    OfflineSpec spec;
    int64_t rendered = 0;
    uint64_t hash = 0;
    double peak = 0.0;
    uint32_t rng = 1;
    std::vector<float> bufL, bufR;

    void mixHash (float v)
    {
        uint32_t bits;
        std::memcpy (&bits, &v, 4);
        hash = (hash ^ bits) * 1099511628211ull;
    }

    double uniform()
    {
        rng ^= rng << 13;
        rng ^= rng >> 17;
        rng ^= rng << 5;
        return (double) rng / 4294967296.0;
    }

    uint8_t* put (uint8_t* p, float x)
    {
        if (spec.bitDepth == 32)
        {
            uint32_t bits;
            std::memcpy (&bits, &x, 4);
            for (int b = 0; b < 4; ++b) *p++ = (uint8_t) (bits >> (8 * b));
            return p;
        }
        const double scale = (double) ((int64_t) 1 << (spec.bitDepth - 1));
        double v = (double) x * scale;
        if (spec.tpdf)
        {
            const double a = uniform();
            const double b = uniform();
            v += a + b - 1.0;
        }
        double q = std::floor (v + 0.5);
        q = std::min (scale - 1.0, std::max (-scale, q));
        const int32_t s = (int32_t) q;
        const uint32_t u = (uint32_t) s;
        for (int b = 0; b < spec.bitDepth / 8; ++b) *p++ = (uint8_t) (u >> (8 * b));
        return p;
    }
};
} // namespace mmrt
