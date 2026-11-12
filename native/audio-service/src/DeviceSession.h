// DAW-ASIO2 (docs/spec/2026-11-09-asio-integration.md §2-§9): device-session rules shared by mm-audio-service and
// mm-device-test. Control thread only, except ResetWatch::onStopped/onStarted (audio or message thread: atomics only).
// Applied to the `asio` backend only; WASAPI keeps its existing open path unchanged.
#pragma once

#include <juce_audio_devices/juce_audio_devices.h>
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <thread>
#include <vector>

namespace mmdev
{
// §2 backend availability. "not available in this build" stays the wording for default/release builds.
constexpr const char* kAsioNotBuilt = "not available in this build (ASIO is enabled in internal builds only)";
constexpr const char* kAsioNoDriver = "no ASIO driver installed";

struct BackendStatus { bool available; juce::String reason; };

inline BackendStatus asioStatus (bool asioBuild, int driverCount)
{
    if (! asioBuild) return { false, kAsioNotBuilt };
    if (driverCount < 1) return { false, kAsioNoDriver };
    return { true, {} };
}

// §2: an ASIO driver is one device; input and output must be the same driver (or input off).
inline juce::String asioPairRule (const juce::String& outputId, const juce::String& inputId)
{
    if (inputId.isEmpty() || inputId == outputId) return {};
    return "ASIO uses one driver for input and output: choose the same driver for both";
}

// §4: channel names of the OPEN driver (ASIOGetChannelInfo via JUCE), for Settings › Audio. At most 32 names of at most
// 64 characters each; an empty name becomes "Channel N" so the list always lines up with the channel index.
constexpr int kMaxChannelNames = 32;
constexpr int kMaxChannelNameChars = 64;

inline juce::StringArray channelNameList (const juce::StringArray& names)
{
    juce::StringArray out;
    for (int i = 0; i < names.size() && i < kMaxChannelNames; ++i)
    {
        const auto n = names[i].trim();
        out.add (n.isEmpty() ? "Channel " + juce::String (i + 1) : n.substring (0, kMaxChannelNameChars));
    }
    return out;
}

// §8: single-client drivers fail in ASIOInit/createBuffers when another application holds them.
inline juce::String asioOpenError (const juce::String& driver, const juce::String& err)
{
    juce::String s = "The ASIO driver \"" + driver.substring (0, 60) + "\" is in use by another application or failed to open";
    if (err.trim().isNotEmpty()) s << " (" << err.trim().substring (0, 80) << ")";
    return s;
}

// §3: offer only what the driver reports. The requested rate is kept when listed; otherwise the driver's current rate
// (if listed), else the nearest listed rate. The requested buffer is kept when listed; otherwise the driver's preferred
// buffer (if listed), else the nearest listed size. Sizes outside 16..16384 are never chosen. Empty lists keep the request.
struct Negotiated { int rate = 0; int buffer = 0; bool rateChanged = false; bool bufferChanged = false; };

inline Negotiated negotiate (const juce::Array<double>& rates, const juce::Array<int>& buffers, double currentRate, int preferredBuffer,
                             int wantRate, int wantBuffer)
{
    Negotiated n { wantRate, wantBuffer, false, false };
    juce::Array<int> r, b;
    for (auto x : rates) if (x > 0 && x == std::floor (x)) r.addIfNotAlreadyThere ((int) x);
    for (auto x : buffers) if (x >= 16 && x <= 16384) b.addIfNotAlreadyThere (x);
    auto nearest = [] (const juce::Array<int>& list, int want)
    {
        int best = list[0];
        for (auto x : list) if (std::abs (x - want) < std::abs (best - want) || (std::abs (x - want) == std::abs (best - want) && x < best)) best = x;
        return best;
    };
    if (! r.isEmpty() && ! r.contains (wantRate))
    {
        const int cur = (int) std::lround (currentRate);
        n.rate = r.contains (cur) ? cur : nearest (r, wantRate);
        n.rateChanged = true;
    }
    if (! b.isEmpty() && ! b.contains (wantBuffer))
    {
        n.buffer = b.contains (preferredBuffer) ? preferredBuffer : nearest (b, wantBuffer);
        n.bufferChanged = true;
    }
    return n;
}

inline Negotiated negotiate (juce::AudioIODevice& d, int wantRate, int wantBuffer)
{
    return negotiate (d.getAvailableSampleRates(), d.getAvailableBufferSizes(), d.getCurrentSampleRate(), d.getDefaultBufferSize(), wantRate, wantBuffer);
}

// §3: opens `d` with the negotiated setup. When the driver refuses it and a last working rate/buffer is known, that setup is
// opened instead (`reverted`), and `error` keeps the driver's text so the user sees why. `error` without `reverted` = not open.
struct OpenResult { juce::String error; Negotiated used; bool reverted = false; };

inline OpenResult openNegotiated (juce::AudioIODevice& d, const juce::BigInteger& ins, const juce::BigInteger& outs, int wantRate, int wantBuffer,
                                  int lastRate, int lastBuffer)
{
    const auto n = negotiate (d, wantRate, wantBuffer);
    const auto err = d.open (ins, outs, (double) n.rate, n.buffer);
    if (err.isEmpty()) return { {}, n, false };
    if (lastRate > 0 && lastBuffer > 0 && (lastRate != n.rate || lastBuffer != n.buffer))
    {
        d.close();
        if (d.open (ins, outs, (double) lastRate, lastBuffer).isEmpty())
            return { err, { lastRate, lastBuffer, lastRate != wantRate, lastBuffer != wantBuffer }, true };
    }
    d.close();
    return { err, n, false };
}

// §6: what the control thread compares each tick to notice a driver-initiated restart or a changed setup.
struct Snapshot
{
    int rate = 0, buffer = 0, inLatency = 0, outLatency = 0;
    bool operator== (const Snapshot& o) const { return rate == o.rate && buffer == o.buffer && inLatency == o.inLatency && outLatency == o.outLatency; }
    bool operator!= (const Snapshot& o) const { return ! (*this == o); }
};

inline Snapshot snapshot (juce::AudioIODevice& d)
{
    return { (int) std::lround (d.getCurrentSampleRate()), d.getCurrentBufferSizeSamples(), std::max (0, d.getInputLatencyInSamples()), std::max (0, d.getOutputLatencyInSamples()) };
}

// Counts audioDeviceStopped calls. JUCE's ASIO device restarts itself on kAsioResetRequest / kAsioBufferSizeChange /
// kAsioResyncRequest / rate change (stop -> close -> open -> start on the message thread); our own close also stops, so the
// owner re-arms after every open/close it does itself. Anything counted after that is a driver-initiated restart.
class ResetWatch
{
public:
    void onStopped() noexcept { stops.fetch_add (1, std::memory_order_relaxed); }
    void arm() noexcept { seen = stops.load (std::memory_order_relaxed); }
    bool takeRestart() noexcept
    {
        const auto s = stops.load (std::memory_order_relaxed);
        if (s == seen) return false;
        seen = s;
        return true;
    }
private:
    std::atomic<uint32_t> stops { 0 };
    uint32_t seen = 0;
};

// Why the control thread re-opens after a reset, for the deviceState reason. Empty = nothing to do.
inline juce::String resetReason (bool restarted, const Snapshot& was, const Snapshot& now)
{
    if (! restarted && was == now) return {};
    if (now.rate != was.rate) return "driver reset: sample rate changed to " + juce::String (now.rate) + " Hz";
    if (now.buffer != was.buffer) return "driver reset: buffer size changed to " + juce::String (now.buffer) + " frames";
    if (now.inLatency != was.inLatency || now.outLatency != was.outLatency) return "driver reset: latency changed";
    return "driver reset";
}

// §4 channel choice (DAW-ASIO2c): the open output pair. `start` is the first channel of a stereo pair (even, ASIO only,
// below the driver's output channel count); a driver with one channel left at `start` opens that one. Empty error = ok.
inline juce::String outputPair (int start, int outputCount, juce::BigInteger& outs)
{
    outs.clear();
    if (outputCount < 1) return "the output device has no channels";
    if (start < 0 || (start % 2) != 0 || start >= outputCount) return "output channel pair not available on this driver";
    outs.setRange (start, std::min (2, outputCount - start), true);
    return {};
}

// §5 measured round trip (DAW-ASIO2c). The impulse is makeImpulse(64) of src/shared/audioRoundTrip.ts, computed by the same
// formula (double, stored as float); test/native/audioServiceV2.test.ts compares the recorded impulse with the TS one.
constexpr int kImpulseLength = 64;
constexpr int kRoundTripTail = 4096; // frames allowed past impulse + 1 s
constexpr int kMaxLoopbackDelay = 4096; // test hook: simulated cable on the null device

inline void roundTripImpulse (float (&out)[kImpulseLength])
{
    const double pi = 3.14159265358979323846;
    for (int i = 0; i < kImpulseLength; ++i)
    {
        const double w = 0.5 - 0.5 * std::cos ((2.0 * pi * i) / (kImpulseLength - 1));
        const uint32_t h = (uint32_t) ((uint64_t) i * 2654435761ull);
        const double sign = (h % 3u) == 0u ? -1.0 : 1.0;
        out[i] = (float) (0.5 * w * sign);
    }
}

// One measurement: plays the impulse once on the open output pair and records input channel 1 for impulse + 1 s.
// Control thread: prepare() (allocates; only while idle), arm(), finished(), disarm(). Audio thread: begin()/step()/end() —
// atomics and writes into the preallocated buffers only (no locks, IPC, disk or allocation). disarm() waits for a running
// callback to leave step() so buffers are never touched by both threads.
class RoundTripCapture
{
public:
    // `loopbackDelay` >= 0 (test hook, null device only): input 1 is output 1 delayed by that many frames (a simulated cable).
    void prepare (int frames, int loopbackDelay)
    {
        roundTripImpulse (imp);
        total = std::max (kImpulseLength, frames);
        rec.assign ((size_t) total, 0.0f);
        loop = std::max (-1, std::min (kMaxLoopbackDelay, loopbackDelay));
        played.assign (loop >= 0 ? (size_t) total : 0, 0.0f);
        pos = 0;
        done.store (false, std::memory_order_relaxed);
    }
    void arm() noexcept { armed.store (true, std::memory_order_seq_cst); }
    bool finished() const noexcept { return done.load (std::memory_order_acquire); }
    void disarm() noexcept
    {
        armed.store (false, std::memory_order_seq_cst);
        while (busy.load (std::memory_order_seq_cst)) std::this_thread::yield();
    }
    const std::vector<float>& recording() const noexcept { return rec; }
    int frames() const noexcept { return total; }

    // Audio thread, once per callback: true while a measurement runs (then step() is called for every frame, end() after).
    bool begin() noexcept
    {
        busy.store (true, std::memory_order_seq_cst);
        if (armed.load (std::memory_order_seq_cst) && ! done.load (std::memory_order_relaxed)) return true;
        busy.store (false, std::memory_order_release);
        return false;
    }
    // Records one input frame (channel 1) and returns the sample to play on outputs 1 + 2 (the impulse, then silence).
    float step (float input) noexcept
    {
        if (pos >= total) return 0.0f;
        const float o = pos < kImpulseLength ? imp[pos] : 0.0f;
        if (loop >= 0) { played[(size_t) pos] = o; input = pos >= loop ? played[(size_t) (pos - loop)] : 0.0f; }
        rec[(size_t) pos] = input;
        if (++pos == total) done.store (true, std::memory_order_release);
        return o;
    }
    void end() noexcept { busy.store (false, std::memory_order_release); }

private:
    float imp[kImpulseLength] = {};
    std::vector<float> rec, played;
    int total = 0, pos = 0, loop = -1;
    std::atomic<bool> armed { false }, busy { false }, done { false };
};
} // namespace mmdev
