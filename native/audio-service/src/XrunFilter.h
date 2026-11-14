#pragma once
#include <algorithm>
#include <cstdint>
#include <deque>

// Control-thread helper (never the audio thread): turns the WASAPI shared-mode "data discontinuity" counter into real dropouts.
// JUCE's WASAPI input counts every AUDCLNT_BUFFERFLAGS_DATA_DISCONTINUITY flag; on a Focusrite Solo 3rd gen shared 441 that is
// ~12/s while the recorder pulls exactly the expected frames (HW-SCARLETT-2f, 60 s run: 739 flags, recDropped 0, recGaps 0).
// A flag is a real dropout only when the engine also fell behind the wall clock: within kWindowMs of the flag the rendered
// block count lagged what the elapsed time should have produced by at least `minLagBlocks` (default 3 blocks = a lost
// stretch, above callback jitter of 1-2 blocks). Bug: JUCE 8 WASAPI shared input, Windows 11.
namespace mmxrun
{
class Filter
{
public:
    static constexpr double kWindowMs = 250.0;

    /** Starts a new window (device opened or reopened). blocks = engine blocks rendered so far, frames per block, rate in Hz. */
    void reset (uint64_t blocksNow, double nowMs, int framesPerBlock, double sampleRate)
    {
        baseBlocks = blocksNow;
        baseMs = nowMs;
        blockMs = framesPerBlock > 0 && sampleRate > 0.0 ? 1000.0 * framesPerBlock / sampleRate : 0.0;
        lastRaw = 0;
        real = 0;
        pending = 0;
        pendingSince = nowMs;
        recent.clear();
        armed = blockMs > 0.0;
    }

    /** One poll: rawCount = device discontinuity counter now. Returns the real dropouts since reset. */
    int poll (int rawCount, uint64_t blocksNow, double nowMs, double minLagBlocks = 3.0)
    {
        if (! armed) return rawCount;
        const double lag = (nowMs - baseMs) / blockMs - (double) (blocksNow - baseBlocks);
        recent.push_back ({ nowMs, lag });
        while (! recent.empty() && nowMs - recent.front().ms > kWindowMs) recent.pop_front();

        const int newFlags = std::max (0, rawCount - lastRaw);
        lastRaw = std::max (lastRaw, rawCount);
        if (newFlags > 0)
        {
            if (pending == 0) pendingSince = nowMs;
            pending += newFlags;
        }
        if (pending > 0 && nowMs - pendingSince > kWindowMs) pending = 0; // no lost stretch came with these flags

        double lowest = lag;
        for (const auto& s : recent) lowest = std::min (lowest, s.lag);
        const double grew = lag - lowest;
        if (pending > 0 && grew >= minLagBlocks)
        {
            real += std::min (pending, std::max (1, (int) (grew / minLagBlocks)));
            pending = 0;
            recent.clear(); // the same stall is not counted twice
            recent.push_back ({ nowMs, lag });
        }
        return real;
    }

    int count() const { return real; }

private:
    struct Sample { double ms, lag; };
    std::deque<Sample> recent;
    uint64_t baseBlocks = 0;
    double baseMs = 0.0, blockMs = 0.0, pendingSince = 0.0;
    int lastRaw = 0, real = 0, pending = 0;
    bool armed = false;
};
}
