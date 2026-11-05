// Multitrack input recording core of mm-audio-service (task DAW-C2). Header only, standard C++17, no JUCE: the same code
// runs in the device callback and in the headless test program (test/rec_test.cpp).
//
// Threads
//   audio thread: RecEngine::process() only. No locks, no allocation, no I/O, no waiting, no unbounded loops: it copies each
//     recording track's input channels into that track's preallocated single-producer/single-consumer ring and updates
//     atomics (peak, clip latch, counters). A full ring never blocks and never discards silently: the frames that did not fit
//     are counted in `lostFrames` (sticky) and the take is flagged, so the user is told the take has a gap.
//   writer thread (control side): RecEngine::drain() moves ring contents to a sink (memory in tests; the crash-safe file
//     capture is DAW-C5). The writer may stall (busy UI, disk, import); the ring holds kRingFrames (about 21 s at 48 kHz)
//     per track, so a stall of several seconds loses nothing.
//   control thread: configure() (between takes, never while recording), arm/gain/monitor atomics, start/stop requests.
// Samples are never altered by clamping: the input gain is clamped to a safe range, and any sample whose magnitude reaches
// 1.0 after gain is counted and latched in `clipped` (float32 keeps the value; nothing clips silently).
#pragma once

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <memory>
#include <string>
#include <thread>
#include <vector>

namespace mmrec
{
constexpr int kMaxRecTracks = 32;
constexpr int kMaxTrackChannels = 8;   // mono, stereo or up to 8 discrete input channels per track
constexpr int kMaxDeviceInputs = 64;
constexpr uint32_t kRingFrames = 1u << 20; // power of two, per track (about 21.8 s at 48 kHz)
constexpr float kMinInputGain = 0.0f;
constexpr float kMaxInputGain = 4.0f;  // +12 dB, same range as track gain (MAX_ROUTE_GAIN)

// Safe input gain: NaN and infinities fall back to unity; the rest is clamped to [0, 4].
inline float clampInputGain (float g)
{
    if (! std::isfinite (g)) return 1.0f;
    return std::min (kMaxInputGain, std::max (kMinInputGain, g));
}

enum class MonitorMode : uint8_t { Off = 0, Software = 1 }; // hardware monitoring happens outside this process (device/driver)

struct TrackStatus
{
    uint64_t recordedFrames = 0; // frames written to the ring since start
    uint64_t lostFrames = 0;     // frames that did not fit (ring full): the take has a gap there
    uint64_t clippedSamples = 0;
    bool clipped = false;
    float peak = 0.0f;           // max |sample| since the previous readPeak()
};

class RecEngine
{
public:
    struct TrackConfig
    {
        int channelCount = 0;                       // 1..kMaxTrackChannels
        int inputs[kMaxTrackChannels] = {};         // device input channel index per track channel
    };

    RecEngine() = default;

    // ---- control thread, not while recording ---------------------------------------------------------------------
    // Returns an empty string on success, otherwise the reason. Allocates the rings (control thread only).
    std::string configure (const std::vector<TrackConfig>& tracks, int deviceInputs)
    {
        if (recording.load()) return "cannot reconfigure while recording";
        if (tracks.size() > (size_t) kMaxRecTracks) return "too many tracks";        if (deviceInputs < 0 || deviceInputs > kMaxDeviceInputs) return "bad input count";
        for (const auto& t : tracks)
        {
            if (t.channelCount < 1 || t.channelCount > kMaxTrackChannels) return "bad channel count";
            for (int c = 0; c < t.channelCount; ++c)
                if (t.inputs[c] < 0 || t.inputs[c] >= deviceInputs) return "input channel not available";
        }
        auto fresh = std::make_unique<Track[]> (std::max<size_t> (1, tracks.size()));
        for (size_t i = 0; i < tracks.size(); ++i)
        {
            fresh[i].cfg = tracks[i];
            fresh[i].ring.assign ((size_t) kRingFrames * (size_t) tracks[i].channelCount, 0.0f);
            fresh[i].gain.store (1.0f);
        }
        // The audio thread may be inside process()/mixMonitor() on the old store: hide it (count = 0), wait until that block is
        // done (busy == 0; a block that starts later sees count 0 and never touches the store), then swap.
        count.store (0);
        quiesce();
        store = std::move (fresh);
        count.store ((int) tracks.size());
        return {};
    }

    // Control thread: returns once no audio block that began before this call is still running (blocks are microseconds).
    void quiesce() const
    {
        while (busy.load() != 0)
            std::this_thread::yield();
    }

    int trackCount() const { return count.load (std::memory_order_acquire); }
    void setArmed (int t, bool on) { if (valid (t)) store[t].armed.store (on); }
    void setGain (int t, float g) { if (valid (t)) store[t].gain.store (clampInputGain (g)); }
    float gain (int t) const { return valid (t) ? store[t].gain.load() : 1.0f; }
    void setMonitor (int t, MonitorMode m) { if (valid (t)) store[t].monitor.store ((uint8_t) m); }
    void resetClip (int t) { if (valid (t)) { store[t].clipped.store (false); } }

    // Start recording every armed track at the next block (control thread). Counters restart. Returns the number armed.
    int start()
    {
        int armed = 0;
        for (int i = 0; i < trackCount(); ++i)
        {
            Track& t = store[i];
            t.recorded.store (0); t.lost.store (0); t.clippedCount.store (0); t.clipped.store (false);
            t.readPos = 0;
            t.writePos.store (0);
            t.readIdx.store (0);
            t.active.store (t.armed.load());
            if (t.active.load()) ++armed;
        }
        recording.store (armed > 0, std::memory_order_release);
        return armed;
    }
    // Stops the audio side; the writer must still drain what is in the rings (stop then drain until empty).
    void stop() { recording.store (false, std::memory_order_release); }
    bool isRecording() const { return recording.load (std::memory_order_acquire); }

    // ---- audio thread -------------------------------------------------------------------------------------------
    // in: device input channels (entries may be null = silence), n frames.
    void process (const float* const* in, int nIn, int n)
    {
        BusyGuard guard (busy);
        const int tracks = count.load();
        const bool rec = recording.load (std::memory_order_acquire);
        for (int ti = 0; ti < tracks; ++ti)
        {
            Track& t = store[ti];
            const int nc = t.cfg.channelCount;
            const float g = t.gain.load (std::memory_order_relaxed);
            const bool active = rec && t.active.load (std::memory_order_relaxed);
            const bool metered = active || t.armed.load (std::memory_order_relaxed);
            if (! metered) continue;

            float peak = 0.0f;
            uint64_t clipN = 0;
            for (int c = 0; c < nc; ++c)
            {
                const int idx = t.cfg.inputs[c];
                const float* src = (idx < nIn) ? in[idx] : nullptr;
                if (src == nullptr) continue;
                for (int i = 0; i < n; ++i)
                {
                    const float a = std::fabs (src[i] * g);
                    peak = std::max (peak, a);
                    if (a >= 1.0f) ++clipN;
                }
            }
            float prev = t.peakBits.load (std::memory_order_relaxed);
            if (peak > prev) t.peakBits.store (peak, std::memory_order_relaxed);
            if (clipN > 0)
            {
                t.clippedCount.fetch_add (clipN, std::memory_order_relaxed);
                t.clipped.store (true, std::memory_order_relaxed);
            }

            if (active)
            {
                const uint64_t w = t.writePos.load (std::memory_order_relaxed);
                const uint64_t r = t.readIdx.load (std::memory_order_acquire);
                const uint64_t freeFrames = kRingFrames - (w - r);
                const int take = (int) std::min<uint64_t> ((uint64_t) n, freeFrames);
                for (int i = 0; i < take; ++i)
                {
                    float* dst = &t.ring[(size_t) ((w + (uint64_t) i) & (kRingFrames - 1)) * (size_t) nc];
                    for (int c = 0; c < nc; ++c)
                    {
                        const int idx = t.cfg.inputs[c];
                        const float* src = (idx < nIn) ? in[idx] : nullptr;
                        dst[c] = src != nullptr ? src[i] * g : 0.0f;
                    }
                }
                t.writePos.store (w + (uint64_t) take, std::memory_order_release);
                t.recorded.fetch_add ((uint64_t) take, std::memory_order_relaxed);
                if (take < n) t.lost.fetch_add ((uint64_t) (n - take), std::memory_order_relaxed);
            }
        }
    }

    // Software monitoring: adds each monitored track's input (after gain) to a stereo bus. Mono is centred (L = R = x), stereo
    // is L/R, more channels fold the first two. gate[t] (0 or 1) is decided by the control side (mute/solo/mode rules).
    void mixMonitor (const float* const* in, int nIn, float* outL, float* outR, int n)
    {
        BusyGuard guard (busy);
        const int tracks = count.load();
        for (int ti = 0; ti < tracks; ++ti)
        {
            Track& t = store[ti];
            if (t.monitor.load (std::memory_order_relaxed) != (uint8_t) MonitorMode::Software) continue;
            if (! t.armed.load (std::memory_order_relaxed)) continue;
            const float g = t.gain.load (std::memory_order_relaxed);
            const int nc = t.cfg.channelCount;
            const int i0 = t.cfg.inputs[0], i1 = t.cfg.inputs[nc > 1 ? 1 : 0];
            const float* a = (i0 < nIn) ? in[i0] : nullptr;
            const float* b = (i1 < nIn) ? in[i1] : nullptr;
            for (int i = 0; i < n; ++i)
            {
                const float l = a != nullptr ? a[i] * g : 0.0f;
                const float r = b != nullptr ? b[i] * g : 0.0f;
                outL[i] += l;
                outR[i] += r;
            }
        }
    }

    // ---- control / writer thread --------------------------------------------------------------------------------
    // Moves everything currently in the ring to sink(const float* interleaved, size_t frames, int channels). Returns frames moved.
    template <class Sink>
    uint64_t drain (int ti, Sink&& sink)
    {
        if (! valid (ti)) return 0;
        Track& t = store[ti];
        const int nc = t.cfg.channelCount;
        uint64_t moved = 0;
        for (;;)
        {
            const uint64_t w = t.writePos.load (std::memory_order_acquire);
            uint64_t r = t.readPos;
            if (r == w) break;
            const size_t start = (size_t) (r & (kRingFrames - 1));
            const size_t run = (size_t) std::min<uint64_t> (w - r, (uint64_t) kRingFrames - start); // contiguous part
            sink (&t.ring[start * (size_t) nc], run, nc);
            t.readPos = r + run;
            t.readIdx.store (t.readPos, std::memory_order_release);
            moved += run;
        }
        return moved;
    }

    // resetPeak = false reads the peak without consuming it (on-demand status; only the periodic event consumes).
    TrackStatus status (int ti, bool resetPeak = true)
    {
        TrackStatus s;
        if (! valid (ti)) return s;
        Track& t = store[ti];
        s.recordedFrames = t.recorded.load();
        s.lostFrames = t.lost.load();
        s.clippedSamples = t.clippedCount.load();
        s.clipped = t.clipped.load();
        s.peak = resetPeak ? t.peakBits.exchange (0.0f) : t.peakBits.load(); // peak since the last read; the UI keeps the hold
        return s;
    }
    bool isArmed (int t) const { return valid (t) && store[t].armed.load(); }
    MonitorMode monitorMode (int t) const { return valid (t) ? (MonitorMode) store[t].monitor.load() : MonitorMode::Off; }
    int channels (int t) const { return valid (t) ? store[t].cfg.channelCount : 0; }
    // Control thread only (it is the one that reconfigures), so no guard is needed for these.
    bool anyArmed() const
    {
        for (int i = 0; i < trackCount(); ++i)
            if (store[i].armed.load()) return true;
        return false;
    }

private:
    struct Track
    {
        TrackConfig cfg;
        std::vector<float> ring;
        std::atomic<bool> armed { false }, active { false }, clipped { false };
        std::atomic<float> gain { 1.0f }, peakBits { 0.0f };
        std::atomic<uint8_t> monitor { 0 };
        std::atomic<uint64_t> writePos { 0 }, readIdx { 0 }, recorded { 0 }, lost { 0 }, clippedCount { 0 };
        uint64_t readPos = 0; // writer thread only
    };
    bool valid (int t) const { return t >= 0 && t < count.load (std::memory_order_acquire); }

    struct BusyGuard
    {
        explicit BusyGuard (std::atomic<int>& b) : busy (b) { busy.fetch_add (1); }   // seq_cst: ordered before the count load
        ~BusyGuard() { busy.fetch_sub (1); }
        std::atomic<int>& busy;
    };

    std::unique_ptr<Track[]> store;
    std::atomic<int> count { 0 };
    mutable std::atomic<int> busy { 0 };
    std::atomic<bool> recording { false };
};
} // namespace mmrec
