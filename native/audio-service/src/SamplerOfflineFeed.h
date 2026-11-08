// DAW-D10 cp4b: offline sampler feed. Puts ONE SamplerSource (immutable sorted note list) on a private offline Engine
// for the named graph track. Unlike live playback, a sample page that is not ready is an EXPORT ERROR, never silence:
// after() fails the render as soon as the source has counted an underrun. The sample (ClipBuf) is already in memory
// (protected audio only ever reaches RAM); nothing here touches disk or a shared cache.
#pragma once
#include "SamplerSource.h"
#include "OfflineRender.h"

namespace mmsampler
{
class SamplerOfflineFeed final : public mmrt::OfflineFeed
{
public:
    SamplerOfflineFeed (std::string graphTrack, std::shared_ptr<mmrt::ClipBuf> buffer, Params p, std::vector<Note> n, int voiceCount = 16)
        : track (std::move (graphTrack)), buf (std::move (buffer)), params (p), notes (std::move (n)), voices (voiceCount) {}
    std::string attach (mmrt::Engine& engine, mmrt::GraphSpec& graph) override
    {
        auto spec = std::find_if (graph.tracks.begin(), graph.tracks.end(), [&] (const mmrt::TrackSpec& s) { return s.id == track; });
        if (spec == graph.tracks.end()) return "unknown graph track";
        if (spec->instrument) return "graph track already has an instrument";
        std::string error;
        source = SamplerSource::create (engine.monoSourceOwner(), engine.sampleRate(), buf, params, std::move (notes), voices, error);
        if (! source) return error;
        spec->instrument = source;
        return {};
    }
    bool before (int frames) override { return frames >= 1 && frames <= mmrt::kMaxBlock && source != nullptr; }
    bool after() override { return source != nullptr && source->underrunCount() == 0; }
    uint32_t underruns() const noexcept { return source ? source->underrunCount() : 0; }
private:
    std::string track;
    std::shared_ptr<mmrt::ClipBuf> buf;
    Params params;
    std::vector<Note> notes;
    int voices;
    std::shared_ptr<SamplerSource> source;
};
}
