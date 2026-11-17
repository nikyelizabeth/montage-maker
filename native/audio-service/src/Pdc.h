// Plugin delay compensation planner and delay ring (DAW-E6). Header only, standard C++17, no JUCE.
//
// Model. Every track has an own latency L (samples its inserts delay the signal: built-in look-ahead + hosted plugin slots,
// a bypassed plugin keeps its reported latency, ME-3). A track's own sources (clips, instrument) enter at time 0; the
// signals it receives from earlier tracks (bus input: main outputs and pre/post sends of other tracks) arrive at the time
// their sender's output was produced. Arrival A(t) = max(0, out(s) for every sender s), out(t) = A(t) + L(t).
//   - own sources are delayed by A(t) so they line up with the bus input (srcDelay),
//   - every edge s -> t (send or main output) is delayed by A(t) - out(s),
//   - every main output to the master is delayed by M - out(s), M = max out(s) of the master's senders.
// So all parallel paths line up at every bus and at the master; M is the graph's total plugin latency (reported, added to
// the output latency for video sync). Sends, aux returns and group buses are edges like any other (ME-3). A sidechain key
// s -> (t, position) is one more edge: delay A(t) + pre - out(s), pre = built-in look-ahead before that position.
// A delay above kMaxPdc is clamped (the path stays late by the excess; `limited` is reported, never a crash or a wait).
//
// Low-latency record mode (R12b). A track marked `live` (armed / monitored while recording) and every track its signal reaches
// (its bus, return, group: the "live path") is never delayed to line up with slower tracks: its own sources and every edge
// leaving it get delay 0, and it never raises anyone's arrival. The live signal reaches the master after only the plugin
// latency on its own path (`liveLatency`). The other tracks stay aligned with each other exactly as in the normal plan; the
// master total M stays >= every path's real latency (nothing is later than the master), so the live path plays early against
// the rest of the mix by up to M - liveLatency. That is the trade-off of the mode; with no live track the plan is identical
// to the normal one (bit-exact).
//
// Threads: plan() runs on the control thread (allocates). DelayRing is allocated on the control thread, written and read
// by the audio thread (or the one graph worker that renders its track), never allocates or waits there.
#pragma once

#include <algorithm>
#include <cstdint>
#include <cstring>
#include <memory>
#include <vector>

namespace mmpdc
{
constexpr int32_t kMaxPdc = 1 << 16;          // 65536 samples (1.37 s at 48 kHz): largest compensating delay per edge
constexpr int32_t kMaxTrackLatency = 192000;  // per track own latency is clamped to this (untrusted plugin values)
constexpr uint32_t kMinRing = 1u << 13;       // smallest ring: small latency changes reuse the ring (history kept)

struct EdgeIn { int to = -1; bool post = false; };
// A sidechain key into this track: post-fader output of the earlier track `from`, read at a chain position whose input is
// `pre` samples behind the track's input (built-in look-ahead of the positions before it; the keyed processor's own
// look-ahead is not counted: its detector reads the undelayed input, so the key lines up with that).
struct KeyEdgeIn { int from = -1; int32_t pre = 0; };

struct TrackIn
{
    int32_t latency = 0;             // own latency (samples), clamped to [0, kMaxTrackLatency]
    int outTo = -1;                  // -1 master, >= 0 a later track, -2 no output (folder)
    std::vector<EdgeIn> sends;       // targets are later tracks (validated by the caller)
    std::vector<KeyEdgeIn> keys;     // sources are earlier tracks (validated by the caller)
    bool live = false;               // low-latency record mode: a live (armed / monitored) track, see above
};

struct TrackPlan
{
    int32_t arrival = 0;             // A(t)
    int32_t out = 0;                 // A(t) + L(t)
    int32_t srcDelay = 0;            // own sources (only matters when the track also has a bus input)
    int32_t outDelay = 0;            // main output (to a bus or the master); 0 for no output
    std::vector<int32_t> sendDelay;  // per send, same order as TrackIn::sends
    std::vector<int32_t> keyDelay;   // per key, same order as TrackIn::keys: delay of the source's post-fader signal
};

struct Plan
{
    std::vector<TrackPlan> tracks;
    int32_t total = 0;               // M: latency of the whole graph at the master (after compensation)
    bool limited = false;            // some delay was clamped to kMaxPdc
    bool active = false;             // some delay is non-zero (otherwise the engine keeps its plain, bit-exact path)
    // Low-latency record mode: samples the live signal is late by at the master (largest over live paths that reach it;
    // 0 when no track is live). In the normal plan a live signal is late by `total` instead.
    int32_t liveLatency = 0;
};

inline int32_t clampLatency (int64_t v) { return v < 0 ? 0 : (v > kMaxTrackLatency ? kMaxTrackLatency : (int32_t) v); }

// Control thread. Tracks are in mix order: every target index is greater than its sender's (checked: a bad edge is ignored).
inline Plan plan (const std::vector<TrackIn>& in)
{
    const int n = (int) in.size();
    Plan p;
    p.tracks.resize ((size_t) n);
    std::vector<int64_t> arrival ((size_t) n, 0), out ((size_t) n, 0);
    // Low-latency record mode: path = live, or reached by a live-path track's main output or send (senders come first, so
    // path[i] is final when track i is visited). lin/lout = when the live content enters / leaves a path track (no waiting).
    // arrival/out of a path track only align its NON-path inputs among themselves.
    std::vector<char> path ((size_t) n, 0);
    std::vector<int64_t> lin ((size_t) n, 0), lout ((size_t) n, 0);
    // late = when the LATEST content leaves a track (a path bus also carries non-path content that waited for its arrival):
    // the master total covers it, so nothing reaches the master after M (the engine relies on that).
    std::vector<int64_t> lateIn ((size_t) n, 0), late ((size_t) n, 0);
    for (int i = 0; i < n; ++i)
    {
        if (in[(size_t) i].live) path[(size_t) i] = 1;
        // A key that would arrive after the keyed position's input delays the keyed track (as a late bus input does), so the
        // key delay A(t) + pre - out(s) is never negative. Live-path keys or keyed tracks never wait (key delay clamped at 0).
        for (auto& k : in[(size_t) i].keys)
            if (k.from >= 0 && k.from < i && ! path[(size_t) k.from] && ! path[(size_t) i])
                arrival[(size_t) i] = std::max (arrival[(size_t) i], out[(size_t) k.from] - (int64_t) std::max (0, k.pre));
        out[(size_t) i] = arrival[(size_t) i] + clampLatency (in[(size_t) i].latency);
        lout[(size_t) i] = lin[(size_t) i] + clampLatency (in[(size_t) i].latency);
        late[(size_t) i] = std::max (arrival[(size_t) i], lateIn[(size_t) i]) + clampLatency (in[(size_t) i].latency);
        auto feed = [&] (int to)
        {
            if (to <= i || to >= n) return;
            lateIn[(size_t) to] = std::max (lateIn[(size_t) to], late[(size_t) i]);
            if (path[(size_t) i]) { path[(size_t) to] = 1; lin[(size_t) to] = std::max (lin[(size_t) to], lout[(size_t) i]); }
            else arrival[(size_t) to] = std::max (arrival[(size_t) to], out[(size_t) i]);
        };
        feed (in[(size_t) i].outTo);
        for (auto& e : in[(size_t) i].sends) feed (e.to);
    }
    // Effective input / output time per track: a path track's own sources enter undelayed and its content leaves at lout.
    std::vector<int64_t> inT ((size_t) n, 0), outT ((size_t) n, 0);
    for (int i = 0; i < n; ++i)
    {
        inT[(size_t) i] = path[(size_t) i] ? 0 : arrival[(size_t) i];
        outT[(size_t) i] = path[(size_t) i] ? lout[(size_t) i] : out[(size_t) i];
    }
    int64_t m = 0, live = 0;
    for (int i = 0; i < n; ++i)
        if (in[(size_t) i].outTo == -1)
        {
            m = std::max (m, late[(size_t) i]); // >= every path's real latency: nothing reaches the master after M
            if (path[(size_t) i]) live = std::max (live, lout[(size_t) i]);
        }
    auto clampDelay = [&] (int64_t d) -> int32_t
    {
        if (d < 0) d = 0; // cannot happen with A = max over senders; kept as a guard
        if (d > kMaxPdc) { p.limited = true; d = kMaxPdc; }
        if (d > 0) p.active = true;
        return (int32_t) d;
    };
    for (int i = 0; i < n; ++i)
    {
        auto& t = p.tracks[(size_t) i];
        const auto& s = in[(size_t) i];
        t.arrival = (int32_t) std::min<int64_t> (inT[(size_t) i], INT32_MAX);
        t.out = (int32_t) std::min<int64_t> (outT[(size_t) i], INT32_MAX);
        t.srcDelay = clampDelay (inT[(size_t) i]);
        auto edge = [&] (int to) -> int32_t
        {
            if (path[(size_t) i]) return 0; // the live path never waits
            if (to == -1) return clampDelay (m - out[(size_t) i]);
            if (to > i && to < n) return clampDelay (arrival[(size_t) to] - out[(size_t) i]);
            return 0;
        };
        t.outDelay = s.outTo == -2 ? 0 : edge (s.outTo);
        t.sendDelay.reserve (s.sends.size());
        for (auto& e : s.sends) t.sendDelay.push_back (edge (e.to));
        t.keyDelay.reserve (s.keys.size());
        for (auto& k : s.keys)
            t.keyDelay.push_back (k.from >= 0 && k.from < i ? clampDelay (inT[(size_t) i] + std::max (0, k.pre) - outT[(size_t) k.from]) : 0);
    }
    p.total = (int32_t) std::min<int64_t> (m, INT32_MAX);
    p.liveLatency = (int32_t) std::min<int64_t> (live, INT32_MAX);
    return p;
}

// Ring capacity for a tap that must serve delays up to `maxDelay` with blocks up to `maxBlock`: a power of two >= kMinRing.
inline uint32_t ringCapacity (int32_t maxDelay, int maxBlock)
{
    const uint64_t need = (uint64_t) std::max (0, maxDelay) + (uint64_t) std::max (1, maxBlock);
    uint32_t c = kMinRing;
    while (c < need) c <<= 1;
    return c;
}

// Stereo history of one signal point of one track (its own sources, pre-fader or post-fader output). Write a block, then
// read the same block delayed by d (0 <= d <= capacity - block). Samples older than what was written since the last
// clear() read as silence (a fresh track, a locate) so no stale audio plays.
class DelayRing
{
public:
    explicit DelayRing (uint32_t capacityPow2)
        : cap (capacityPow2), mask (capacityPow2 - 1), l (new float[capacityPow2]()), r (new float[capacityPow2]()) {}

    uint32_t capacity() const { return cap; }
    void clear() { filled = 0; } // audio thread: O(1), stale history is masked, not erased

    // Audio thread. n <= capacity.
    void write (const float* inL, const float* inR, int n)
    {
        for (int i = 0; i < n; ++i) { l[(w + (uint32_t) i) & mask] = inL[i]; r[(w + (uint32_t) i) & mask] = inR[i]; }
        w = (w + (uint32_t) n) & mask;
        filled = std::min<uint64_t> (filled + (uint64_t) n, (uint64_t) cap);
    }

    // Audio thread: the last written block of n frames, delayed by d. d + n <= capacity (clamped otherwise).
    void read (float* outL, float* outR, int n, int32_t d) const
    {
        if (d < 0) d = 0;
        if ((uint64_t) d + (uint64_t) n > cap) d = (int32_t) (cap - (uint32_t) n);
        const uint32_t start = (w - (uint32_t) n - (uint32_t) d) & mask;
        for (int i = 0; i < n; ++i)
        {
            const uint64_t age = (uint64_t) d + (uint64_t) (n - i); // 1 = the newest written sample
            const bool valid = age <= filled;
            outL[i] = valid ? l[(start + (uint32_t) i) & mask] : 0.0f;
            outR[i] = valid ? r[(start + (uint32_t) i) & mask] : 0.0f;
        }
    }

private:
    uint32_t cap, mask, w = 0;
    uint64_t filled = 0;
    std::unique_ptr<float[]> l, r;
};
}
