// MX-racksb cp1: audio-callback side of an instrument rack. Mirrors src/shared/music/rack.ts (routeRackNote + RackVoices)
// exactly. POD only: no allocation, locks, IPC or exceptions. The control side builds a RackSnapshot (fixed arrays) off the
// audio thread and publishes it through the existing graph path; the callback only reads it.
#pragma once
#include <algorithm>
#include <array>
#include <cstdint>

namespace mmrack
{
constexpr int kMaxLayers = 8;      // RACK_CAPS.layers
constexpr int kMaxVoices = 64;     // RACK_CAPS.voiceCap
constexpr int kHostedLimit = 4;    // RACK_HOSTED_LIMIT

enum class Policy : uint8_t { DropOldest = 0, DropNewest = 1 };

struct Layer
{
    int slot = -1;                 // index into the track's plugin slots, -1 = pass-through
    int keyLo = 0, keyHi = 127, keyFade = 0;
    int velLo = 1, velHi = 127, velFade = 0;
    float gain = 1.0f;             // linear, macro-folded
    bool passThrough = true;
};

struct Snapshot
{
    int voiceCap = 16;
    Policy policy = Policy::DropOldest;
    int layerCount = 0;
    std::array<Layer, kMaxLayers> layers {};
};

struct Hit { int layer; int slot; float gain; };

// 0..1 across one range: 1 inside, linear ramp over `fade` steps from each edge, 0 outside.
inline double zoneGain (int v, int lo, int hi, int fade) noexcept
{
    if (v < lo || v > hi) return 0.0;
    if (fade <= 0) return 1.0;
    const int edge = std::min (v - lo, hi - v);
    return edge >= fade ? 1.0 : double (edge + 1) / double (fade + 1);
}

// Fills `out` (capacity kMaxLayers) with the running layers a note plays; returns how many.
inline int route (const Snapshot& s, int key, int velocity, std::array<Hit, kMaxLayers>& out) noexcept
{
    int n = 0;
    for (int i = 0; i < s.layerCount && i < kMaxLayers; ++i)
    {
        const auto& l = s.layers[(size_t) i];
        if (l.passThrough) continue;
        const double g = zoneGain (key, l.keyLo, l.keyHi, l.keyFade) * zoneGain (velocity, l.velLo, l.velHi, l.velFade);
        if (g > 0.0) out[(size_t) n++] = { i, l.slot, float (g * l.gain) };
    }
    return n;
}

// Voice-cap bookkeeping (same policy as RackVoices in rack.ts). Fixed storage, oldest first.
class Voices
{
public:
    void configure (int cap, Policy p) noexcept { cap_ = std::clamp (cap, 1, kMaxVoices); policy_ = p; reset(); }
    void reset() noexcept { live_ = 0; dropped_ = 0; }
    int active() const noexcept { return live_; }
    uint64_t dropped() const noexcept { return dropped_; }
    // Starts up to `count` voices for `key`; keys of voices ended to make room go to `stolen` (capacity kMaxVoices), count in stolenN.
    int noteOn (int key, int count, std::array<int, kMaxVoices>& stolen, int& stolenN) noexcept
    {
        stolenN = 0;
        const int want = std::min (count, cap_);
        if (policy_ == Policy::DropNewest && live_ + count > cap_) { dropped_ += (uint64_t) count; return 0; }
        while (live_ + want > cap_ && live_ > 0)
        {
            stolen[(size_t) stolenN++] = keys_[0];
            for (int i = 1; i < live_; ++i) keys_[(size_t) i - 1] = keys_[(size_t) i];
            --live_; ++dropped_;
        }
        for (int i = 0; i < want; ++i) keys_[(size_t) live_++] = key;
        dropped_ += (uint64_t) (count - want);
        return want;
    }
    int noteOff (int key) noexcept
    {
        int w = 0;
        for (int i = 0; i < live_; ++i) if (keys_[(size_t) i] != key) keys_[(size_t) w++] = keys_[(size_t) i];
        const int ended = live_ - w;
        live_ = w;
        return ended;
    }
private:
    int cap_ = 16, live_ = 0;
    Policy policy_ = Policy::DropOldest;
    uint64_t dropped_ = 0;
    std::array<int, kMaxVoices> keys_ {};
};
} // namespace mmrack
