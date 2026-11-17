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
constexpr int kMaxTakes = 256;          // loop cycles kept as separate takes per recording; more join the last take (flagged)
constexpr int64_t kMinLoopFrames = 64;
constexpr int64_t kNoPunchIn = -(int64_t (1) << 60);
constexpr int64_t kNoPunchOut = int64_t (1) << 60;
constexpr float kMinInputGain = 0.0f;
constexpr float kMaxInputGain = 4.0f;  // +12 dB, same range as track gain (MAX_ROUTE_GAIN)
constexpr int64_t kMaxPreRollFrames = 480000; // MAX_SIGNAL_PREROLL_SAMPLES in shared/music/recordSafe.ts (10 s at 48 kHz)
// R12b-resampling-b internal sources: tap t (0..kMaxTaps-1) is a stereo signal of the device callback's chunk, given to process()
// as taps[2t] (left) and taps[2t+1] (right). The service uses taps 0..63 for the engine's track slots (post-fader output) and
// kTapMaster for the master mix; this header only knows the numbers.
constexpr int kMaxTaps = 65;
constexpr int kTapMaster = 64;
constexpr int kTapChannels = 2 * kMaxTaps;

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
        int inputs[kMaxTrackChannels] = {};         // device input channel index per track channel (tap tracks: tap channels)
        int tap = -1;                               // -1 = device inputs; else the internal source 0..kMaxTaps-1 (stereo)

        // A track recording internal source `t`: two channels reading taps[2t] and taps[2t+1].
        static TrackConfig fromTap (int t)
        {
            TrackConfig c;
            c.tap = t;
            c.channelCount = 2;
            c.inputs[0] = 2 * t;
            c.inputs[1] = 2 * t + 1;
            return c;
        }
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
            if (t.tap >= 0)
            {
                if (t.tap >= kMaxTaps || t.channelCount != 2 || t.inputs[0] != 2 * t.tap || t.inputs[1] != 2 * t.tap + 1) return "bad record source";
                continue;
            }
            if (t.tap != -1) return "bad record source";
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
    // Control thread. Returns false (track stays disarmed) when record-safe is on: native backstop for the control-plane gate
    // (shared/music/recordSafe.ts canArmRecordSafe). Disarming always succeeds.
    bool setArmed (int t, bool on)
    {
        if (! valid (t)) return false;
        if (on && store[t].recordSafe.load()) return false;
        store[t].armed.store (on);
        return true;
    }
    // Control thread. Turning record-safe on also disarms the track (a take already running keeps recording until stop).
    void setRecordSafe (int t, bool on)
    {
        if (! valid (t)) return;
        store[t].recordSafe.store (on);
        if (on) store[t].armed.store (false);
    }
    bool isRecordSafe (int t) const { return valid (t) && store[t].recordSafe.load(); }

    // Record-on-signal (mirrors findSignalTrigger in shared/music/recordSafe.ts). When enabled, an armed track keeps nothing
    // until a kept frame's input (after input gain, any channel) reaches thresholdLinear; then it keeps from
    // trigger − preRollFrames, floored at the first frame of the current pass inside the punch window (the "0" of the TS plan).
    // Control thread, not while recording; allocates the pre-roll buffer here so the audio thread never allocates.
    // thresholdLinear must be finite and in (0, 1]; preRollFrames in [0, kMaxPreRollFrames]. Invalid settings, or enabled =
    // false, make the track an ordinary armed record (a take is never silently dropped because of bad settings).
    // Returns an empty string when applied, otherwise the reason (the track is then an ordinary record).
    std::string setRecordOnSignal (int t, bool enabled, float thresholdLinear, int64_t preRollFrames)
    {
        if (! valid (t)) return "no such recording track";
        if (recording.load()) return "cannot change record-on-signal while recording";
        quiesce(); // a block that began before the last stop() may still be in writeFrames(): let it finish
        Track& tr = store[t];
        tr.sigEnabled = false;
        tr.sigThreshold = 1.0f;
        tr.preCap = 0;
        if (! enabled) return {};
        if (! std::isfinite (thresholdLinear) || thresholdLinear <= 0.0f || thresholdLinear > 1.0f) return "bad record-on-signal threshold";
        if (preRollFrames < 0 || preRollFrames > kMaxPreRollFrames) return "bad record-on-signal pre-roll";
        tr.pre.assign ((size_t) preRollFrames * (size_t) tr.cfg.channelCount, 0.0f);
        tr.preCap = preRollFrames;
        tr.sigThreshold = thresholdLinear;
        tr.sigEnabled = true;
        return {};
    }
    bool recordOnSignal (int t) const { return valid (t) && store[t].sigEnabled; }
    // True while an armed record-on-signal track is recording but has not reached its threshold yet (status only).
    bool waitingForSignal (int t) const { return valid (t) && store[t].waitingA.load (std::memory_order_relaxed); }
    void setGain (int t, float g) { if (valid (t)) store[t].gain.store (clampInputGain (g)); }
    float gain (int t) const { return valid (t) ? store[t].gain.load() : 1.0f; }
    void setMonitor (int t, MonitorMode m) { if (valid (t)) store[t].monitor.store ((uint8_t) m); }
    void resetClip (int t) { if (valid (t)) { store[t].clipped.store (false); } }

    // DAW-C3: where on the timeline the next start() begins and which part of it is kept. All positions are timeline samples
    // (project rate; the control side converts bars/beats/ticks through shared/music/timebase.ts, never here).
    //   origin    timeline position of the first frame processed after start() (may be negative: count-in / pre-roll)
    //   punchIn   first frame kept (inclusive); punchOut  first frame NOT kept (exclusive). Frames outside are never written.
    //   loopStart/loopEnd  when loopEnd > loopStart the position wraps from loopEnd back to loopStart and every pass is a new take.
    // Defaults record everything from 0 without a loop (the DAW-C2 behaviour).
    struct Window
    {
        int64_t origin = 0;
        int64_t punchIn = kNoPunchIn;
        int64_t punchOut = kNoPunchOut;
        int64_t loopStart = 0;
        int64_t loopEnd = 0;
    };

    // Control thread, not while recording. Returns an empty string on success, otherwise the reason (window unchanged).
    std::string setWindow (const Window& w)
    {
        if (recording.load()) return "cannot change the record window while recording";
        const auto inRange = [] (int64_t v) { return v >= kNoPunchIn && v <= kNoPunchOut; };
        if (! (inRange (w.origin) && inRange (w.punchIn) && inRange (w.punchOut) && inRange (w.loopStart) && inRange (w.loopEnd))) return "position out of range";
        if (w.punchOut <= w.punchIn) return "punch-out must be after punch-in";
        if (w.loopEnd != 0 || w.loopStart != 0)
        {
            if (w.loopStart < 0) return "loop start must not be negative";
            if (w.loopEnd - w.loopStart < kMinLoopFrames) return "loop is too short";
            if (w.origin >= w.loopEnd) return "recording must start before the loop end";
        }
        window = w;
        return {};
    }

    // Start recording every armed track at the next block (control thread). Counters restart. Returns the number armed.
    int start()
    {
        int armed = 0;
        posA.store (window.origin);
        cycleA.store (0);
        for (int i = 0; i < trackCount(); ++i)
        {
            Track& t = store[i];
            t.recorded.store (0); t.lost.store (0); t.clippedCount.store (0); t.clipped.store (false);
            t.readPos = 0;
            t.readTake = 0;
            t.lastCycle = -1;
            t.takeCount.store (0);
            t.takesOverflow.store (false);
            t.writePos.store (0);
            t.readIdx.store (0);
            t.active.store (t.armed.load());
            t.waiting = t.active.load() && t.sigEnabled; // published to the audio thread by the release store of `recording`
            t.waitingA.store (t.waiting);
            t.preFill = 0;
            t.preW = 0;
            t.preCycle = -1;
            if (t.active.load()) ++armed;
        }
        recording.store (armed > 0, std::memory_order_release);
        return armed;
    }
    // Stops the audio side; the writer must still drain what is in the rings (stop then drain until empty).
    void stop() { recording.store (false, std::memory_order_release); }
    bool isRecording() const { return recording.load (std::memory_order_acquire); }

    // ---- audio thread -------------------------------------------------------------------------------------------
    // in: device input channels (entries may be null = silence), n frames. taps: kTapChannels internal source channels of the
    // same n frames (nullptr, or entries null = silence), read by tracks configured with a tap.
    void process (const float* const* in, int nIn, int n, const float* const* taps = nullptr)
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
                const float* src = source (t, c, in, nIn, taps);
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

        }
        if (! rec) return;

        // DAW-C3: walk the block in segments that never cross the loop end; inside each, keep exactly [punchIn, punchOut).
        // Integer arithmetic only, so a boundary lands on its sample at any block size. At most n segments (loop >= kMinLoopFrames).
        const bool loopOn = window.loopEnd > window.loopStart;
        int done = 0;
        int64_t pos = posA.load (std::memory_order_relaxed);
        int64_t cycle = cycleA.load (std::memory_order_relaxed);
        while (done < n)
        {
            int64_t seg = n - done;
            if (loopOn) seg = std::min<int64_t> (seg, window.loopEnd - pos);
            const int64_t a = std::max<int64_t> (0, window.punchIn - pos);
            const int64_t b = std::min<int64_t> (seg, window.punchOut - pos);
            if (b > a)
            {
                for (int ti = 0; ti < tracks; ++ti)
                {
                    Track& t = store[ti];
                    if (t.active.load (std::memory_order_relaxed))
                        writeFrames (t, in, nIn, taps, done + (int) a, (int) (b - a), pos + a, cycle);
                }
            }
            pos += seg;
            done += (int) seg;
            if (loopOn && pos >= window.loopEnd) { pos = window.loopStart; ++cycle; }
        }
        posA.store (pos, std::memory_order_relaxed);
        cycleA.store (cycle, std::memory_order_relaxed);
    }

    // Timeline position of the next frame (audio thread's counter; control side reads it for reports only).
    int64_t position() const { return posA.load (std::memory_order_relaxed); }
    int64_t loopCycle() const { return cycleA.load (std::memory_order_relaxed); }

    // ---- takes (one per loop cycle that kept at least one frame; a plain record is one take) ---------------------------
    int takeCount (int ti) const { return valid (ti) ? store[ti].takeCount.load (std::memory_order_acquire) : 0; }
    bool takesOverflowed (int ti) const { return valid (ti) && store[ti].takesOverflow.load(); }
    struct TakeInfo { uint64_t startFrame = 0; int64_t timelinePos = 0; uint64_t frames = 0; int64_t cycle = 0; };
    TakeInfo takeInfo (int ti, int k) const
    {
        TakeInfo r;
        if (! valid (ti) || k < 0 || k >= takeCount (ti)) return r;
        const Track& t = store[ti];
        r.startFrame = t.takeStart[k];
        r.timelinePos = t.takePos[k];
        r.cycle = t.takeCycle[k];
        const uint64_t end = (k + 1 < takeCount (ti)) ? t.takeStart[k + 1] : t.writePos.load (std::memory_order_acquire);
        r.frames = end - r.startFrame;
        return r;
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
            if (t.cfg.tap >= 0) continue; // an internal source is already in the mix: monitoring it again would double it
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
        return drainTakes (ti, [&] (const float* p, size_t frames, int nc, int) { sink (p, frames, nc); });
    }

    // Same, but a run never crosses a take boundary and the sink also gets the take index: sink(p, frames, channels, take).
    template <class Sink>
    uint64_t drainTakes (int ti, Sink&& sink)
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
            const int tc = t.takeCount.load (std::memory_order_acquire); // published before the frames of that take
            while (t.readTake + 1 < tc && t.takeStart[t.readTake + 1] <= r) ++t.readTake;
            const uint64_t limit = (t.readTake + 1 < tc) ? std::min<uint64_t> (w, t.takeStart[t.readTake + 1]) : w;
            const size_t start = (size_t) (r & (kRingFrames - 1));
            const size_t run = (size_t) std::min<uint64_t> (limit - r, (uint64_t) kRingFrames - start); // contiguous part
            sink (&t.ring[start * (size_t) nc], run, nc, t.readTake);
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
    int tapOf (int t) const { return valid (t) ? store[t].cfg.tap : -1; } // internal source of track t, -1 = device inputs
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
        std::atomic<bool> armed { false }, active { false }, clipped { false }, recordSafe { false };
        // Record-on-signal. sig* and pre/preCap: written by the control thread only while not recording (after quiesce()).
        // waiting/preW/preFill/preCycle: set by start() before `recording` is published, then audio thread only.
        bool sigEnabled = false;
        float sigThreshold = 1.0f;     // linear, after input gain
        std::vector<float> pre;        // pre-roll circle, preCap frames interleaved
        int64_t preCap = 0;
        bool waiting = false;
        std::atomic<bool> waitingA { false }; // status copy of `waiting`
        int64_t preW = 0;              // next pre-roll slot
        int64_t preFill = 0;           // frames held (<= preCap); all from the current pass and contiguous on the timeline
        int64_t preCycle = -1;
        std::atomic<float> gain { 1.0f }, peakBits { 0.0f };
        std::atomic<uint8_t> monitor { 0 };
        std::atomic<uint64_t> writePos { 0 }, readIdx { 0 }, recorded { 0 }, lost { 0 }, clippedCount { 0 };
        uint64_t readPos = 0; // writer thread only
        int readTake = 0;     // writer thread only
        int64_t lastCycle = -1; // audio thread only: loop cycle of the take in progress
        std::atomic<int> takeCount { 0 };
        std::atomic<bool> takesOverflow { false };
        uint64_t takeStart[kMaxTakes] = {};  // ring frame index where each take begins (written before takeCount is published)
        int64_t takePos[kMaxTakes] = {};     // timeline sample of each take's first frame
        int64_t takeCycle[kMaxTakes] = {};
    };

    // Audio thread: keeps `cnt` frames (block offset `off`, first frame at timeline sample `tpos`), starting a new take when the
    // loop cycle changed since the last kept frame. A record-on-signal track that is still waiting scans the frames for the threshold first: frames before the trigger only
    // go to the bounded pre-roll circle; at the trigger the held pre-roll is committed, then the rest as usual. O(cnt * channels).
    void writeFrames (Track& t, const float* const* in, int nIn, const float* const* taps, int off, int cnt, int64_t tpos, int64_t cycle)
    {
        if (t.waiting)
        {
            if (t.preCycle != cycle) { t.preFill = 0; t.preW = 0; t.preCycle = cycle; } // pre-roll never spans a loop wrap
            const int trig = findTrigger (t, in, nIn, taps, off, cnt);
            holdPreRoll (t, in, nIn, taps, off, trig < 0 ? cnt : trig);
            if (trig < 0) return;
            t.waiting = false;
            t.waitingA.store (false, std::memory_order_relaxed);
            commitPreRoll (t, tpos + trig, cycle);
            off += trig;
            cnt -= trig;
            tpos += trig;
        }
        commitFrames (t, in, nIn, taps, off, cnt, tpos, cycle);
    }

    // Audio thread: first frame index in [0, cnt) whose |x * gain| reaches the threshold on any channel, or -1.
    int findTrigger (const Track& t, const float* const* in, int nIn, const float* const* taps, int off, int cnt) const
    {
        const float g = t.gain.load (std::memory_order_relaxed);
        const float thr = t.sigThreshold;
        int first = -1;
        for (int c = 0; c < t.cfg.channelCount; ++c)
        {
            const float* src = source (t, c, in, nIn, taps);
            if (src == nullptr) continue;
            const int lim = first < 0 ? cnt : first;
            for (int i = 0; i < lim; ++i)
                if (std::fabs (src[off + i] * g) >= thr) { first = i; break; }
        }
        return first;
    }

    // Audio thread: pushes `cnt` frames into the pre-roll circle (only the last preCap frames survive).
    void holdPreRoll (Track& t, const float* const* in, int nIn, const float* const* taps, int off, int cnt)
    {
        if (t.preCap <= 0 || cnt <= 0) return;
        const int nc = t.cfg.channelCount;
        const float g = t.gain.load (std::memory_order_relaxed);
        const int skip = (int) std::max<int64_t> (0, (int64_t) cnt - t.preCap); // older frames would be overwritten anyway
        for (int i = skip; i < cnt; ++i)
        {
            float* dst = &t.pre[(size_t) t.preW * (size_t) nc];
            for (int c = 0; c < nc; ++c)
            {
                const float* src = source (t, c, in, nIn, taps);
                dst[c] = src != nullptr ? src[off + i] * g : 0.0f;
            }
            t.preW = (t.preW + 1 == t.preCap) ? 0 : t.preW + 1;
        }
        t.preFill = std::min<int64_t> (t.preCap, t.preFill + cnt);
    }

    // Audio thread: commits the held pre-roll (the preFill frames just before timeline sample `triggerPos`) as the take start.
    void commitPreRoll (Track& t, int64_t triggerPos, int64_t cycle)
    {
        const int64_t n = t.preFill;
        if (n <= 0) return;
        const int nc = t.cfg.channelCount;
        const uint64_t w = t.writePos.load (std::memory_order_relaxed);
        beginTake (t, w, triggerPos - n, cycle);
        const uint64_t r = t.readIdx.load (std::memory_order_acquire);
        const uint64_t freeFrames = kRingFrames - (w - r);
        const int64_t take = std::min<int64_t> (n, (int64_t) freeFrames);
        int64_t slot = (t.preW - n + t.preCap) % t.preCap; // oldest held frame
        for (int64_t i = 0; i < take; ++i)
        {
            const float* src = &t.pre[(size_t) slot * (size_t) nc];
            float* dst = &t.ring[(size_t) ((w + (uint64_t) i) & (kRingFrames - 1)) * (size_t) nc];
            std::memcpy (dst, src, sizeof (float) * (size_t) nc);
            slot = (slot + 1 == t.preCap) ? 0 : slot + 1;
        }
        t.writePos.store (w + (uint64_t) take, std::memory_order_release);
        t.recorded.fetch_add ((uint64_t) take, std::memory_order_relaxed);
        if (take < n) t.lost.fetch_add ((uint64_t) (n - take), std::memory_order_relaxed);
        t.preFill = 0;
    }

    // Audio thread: starts a new take at ring frame `w` / timeline `tpos` when the loop cycle changed since the last kept frame.
    void beginTake (Track& t, uint64_t w, int64_t tpos, int64_t cycle)
    {
        if (t.lastCycle == cycle) return;
        const int k = t.takeCount.load (std::memory_order_relaxed);
        if (k < kMaxTakes)
        {
            t.takeStart[k] = w; t.takePos[k] = tpos; t.takeCycle[k] = cycle;
            t.takeCount.store (k + 1, std::memory_order_release);
        }
        else t.takesOverflow.store (true, std::memory_order_relaxed); // the rest of the cycles join the last take, flagged
        t.lastCycle = cycle;
    }

    // Audio thread: copies `cnt` kept frames into the ring (a full ring counts the rest in `lost`, never blocks).
    void commitFrames (Track& t, const float* const* in, int nIn, const float* const* taps, int off, int cnt, int64_t tpos, int64_t cycle)
    {
        if (cnt <= 0) return;
        const int nc = t.cfg.channelCount;
        const float g = t.gain.load (std::memory_order_relaxed);
        const uint64_t w = t.writePos.load (std::memory_order_relaxed);
        beginTake (t, w, tpos, cycle);
        const uint64_t r = t.readIdx.load (std::memory_order_acquire);
        const uint64_t freeFrames = kRingFrames - (w - r);
        const int take = (int) std::min<uint64_t> ((uint64_t) cnt, freeFrames);
        for (int i = 0; i < take; ++i)
        {
            float* dst = &t.ring[(size_t) ((w + (uint64_t) i) & (kRingFrames - 1)) * (size_t) nc];
            for (int c = 0; c < nc; ++c)
            {
                const float* src = source (t, c, in, nIn, taps);
                dst[c] = src != nullptr ? src[off + i] * g : 0.0f;
            }
        }
        t.writePos.store (w + (uint64_t) take, std::memory_order_release);
        t.recorded.fetch_add ((uint64_t) take, std::memory_order_relaxed);
        if (take < cnt) t.lost.fetch_add ((uint64_t) (cnt - take), std::memory_order_relaxed);
    }

    bool valid (int t) const { return t >= 0 && t < count.load (std::memory_order_acquire); }

    // Audio thread: channel c of a track's source (a device input, or a tap channel; configure() bounds both indexes).
    static const float* source (const Track& t, int c, const float* const* in, int nIn, const float* const* taps)
    {
        const int idx = t.cfg.inputs[c];
        if (t.cfg.tap >= 0) return taps != nullptr ? taps[idx] : nullptr;
        return idx < nIn ? in[idx] : nullptr;
    }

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
    Window window;          // control thread writes it only while not recording
    std::atomic<int64_t> posA { 0 };    // audio thread writes after each block (start() sets it before recording is published)
    std::atomic<int64_t> cycleA { 0 };
};
} // namespace mmrec
