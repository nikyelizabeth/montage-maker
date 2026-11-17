// MX-2: input monitoring, cue (headphone) mixes and talkback. Header-only, no JUCE, no allocation, no locks: every setter is an
// atomic store on a fixed-size table (control thread), process() is the only audio-thread call.
//
// Model
//   Source   one monitored input (mono or stereo pair of device input channels): fader gain, pan, mode Off | Auto | Manual.
//            Auto monitors while the track is armed, Manual always, Off never. Monitoring is OFF until the user chooses it
//            (default mode Off), so a plain project never routes an input to an output.
//   Main     the main monitor bus (stereo, added to the caller's L/R like RecEngine::mixMonitor): input * gain, balance pan.
//   Cue      up to kMaxCues headphone mixes, each on its own stereo output pair. Per source: send level, pre/post fader,
//            send pan (or follow the source pan), send mute. Per cue: level, mute, optional hearing-protection limiter.
//   Talkback one mic input channel sent to the selected cue mixes (momentary = while held, latch = toggles) and optionally
//            dimming the main bus (auto-dim) while active.
// Pre-fader send = raw input * send level (the monitor fader is bypassed); post-fader = input * gain * send level.
// A cue send is live only while its source is monitoring (mode Auto + armed, or Manual); a cue never reaches an output unless
// the user assigned that cue an output pair, so nothing is routed by default.
#pragma once

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <string>
#include <vector>

namespace mmmon
{
constexpr int kMaxSources = 32;
constexpr int kMaxCues = 4;
constexpr float kMaxMonGain = 4.0f; // +12 dB, same range as the track faders

enum class Mode : uint8_t { Off = 0, Auto = 1, Manual = 2 };

inline float clampGain (float g) { return std::isfinite (g) ? std::min (kMaxMonGain, std::max (0.0f, g)) : 1.0f; }
inline float clampPan (float p) { return std::isfinite (p) ? std::min (1.0f, std::max (-1.0f, p)) : 0.0f; }
inline float dbToGain (float db) { return std::pow (10.0f, db / 20.0f); }

// Balance law: centre = unity on both sides, so a centred mono input is L = R = x (same as the RecEngine monitor).
inline void panGains (float pan, float& l, float& r) { l = pan <= 0.0f ? 1.0f : 1.0f - pan; r = pan >= 0.0f ? 1.0f : 1.0f + pan; }

// Monitoring latency shown to the user: device input + output latency (frames, as reported by the driver) + any extra
// (plugin latency on the monitored path / PDC offset). Direct monitoring through the device driver has zero of ours.
struct Latency
{
    double inputMs = 0, outputMs = 0, extraMs = 0, totalMs = 0;
};
inline Latency monitoringLatency (int inputFrames, int outputFrames, int extraFrames, double rate)
{
    Latency l;
    if (! (rate > 0.0)) return l;
    l.inputMs = std::max (0, inputFrames) * 1000.0 / rate;
    l.outputMs = std::max (0, outputFrames) * 1000.0 / rate;
    l.extraMs = std::max (0, extraFrames) * 1000.0 / rate;
    l.totalMs = l.inputMs + l.outputMs + l.extraMs;
    return l;
}

// MX-2i cp2 (ME-3): acoustic feedback detector. Audio thread only, allocation-free. Per window of ~2048 frames it keeps the level (dBFS) of the
// monitored microphone and of the speaker bus; a loop shows as the mic level rising window after window together with the speaker level
// (Pearson correlation of the two level series) above an audible floor. Stationary, decaying or uncorrelated signals never trip it.
class FeedbackGuard
{
public:
    static constexpr int kHist = 8;            // windows examined
    static constexpr int kWindow = 2048;       // frames per window
    static constexpr float kMinStepDb = 1.0f;  // every window must rise at least this much
    static constexpr float kFloorDb = -40.0f;  // the mic must be at least this loud at the end
    static constexpr float kMinCorr = 0.9f;    // mic and speaker level series must move together

    void reset() noexcept { count = 0; frames = 0; accM = accS = 0.0; }

    // Returns true while the detector considers the loop active (it keeps returning true on every window that still qualifies).
    bool feed (const float* mic, const float* spk, int n) noexcept
    {
        bool trip = false;
        for (int i = 0; i < n; ++i)
        {
            const double m = mic[i], s = spk[i];
            accM += m * m; accS += s * s;
            if (++frames == kWindow)
            {
                push (toDb (accM / kWindow), toDb (accS / kWindow));
                accM = accS = 0.0; frames = 0;
                trip = evaluate();
            }
        }
        return trip;
    }

private:
    static float toDb (double meanSquare) noexcept
    {
        if (! std::isfinite (meanSquare) || meanSquare <= 1e-12) return -120.0f;
        return (float) (10.0 * std::log10 (meanSquare));
    }
    void push (float m, float s) noexcept
    {
        if (count == kHist) { for (int i = 1; i < kHist; ++i) { mic[i - 1] = mic[i]; spk[i - 1] = spk[i]; } --count; }
        mic[count] = m; spk[count] = s; ++count;
    }
    bool evaluate() const noexcept
    {
        if (count < kHist || mic[kHist - 1] < kFloorDb) return false;
        for (int i = 1; i < kHist; ++i) if (mic[i] - mic[i - 1] < kMinStepDb) return false;
        double mm = 0, ms = 0;
        for (int i = 0; i < kHist; ++i) { mm += mic[i]; ms += spk[i]; }
        mm /= kHist; ms /= kHist;
        double sxy = 0, sxx = 0, syy = 0;
        for (int i = 0; i < kHist; ++i) { const double a = mic[i] - mm, b = spk[i] - ms; sxy += a * b; sxx += a * a; syy += b * b; }
        return sxx > 1e-9 && syy > 1e-9 && sxy / std::sqrt (sxx * syy) >= kMinCorr;
    }

    float mic[kHist] {}, spk[kHist] {};
    int count = 0, frames = 0;
    double accM = 0.0, accS = 0.0;
};

class MonitorMix
{
public:
    // ---- control thread: feedback guard (MX-2i cp2) ---------------------------------------------------------------------
    // The detector watches the first source that feeds the main (speaker) bus. When it trips the event latches (feedbackTripped) and,
    // with auto-mute on (the default), the main monitor bus ramps to silence; clearFeedback() re-arms it (the user's decision).
    void setFeedbackGuard (bool autoMute) { fbAutoMute.store (autoMute); }
    bool feedbackTripped() const { return fbTripped.load (std::memory_order_acquire); }
    void clearFeedback() { fbTripped.store (false, std::memory_order_release); fbReset.store (true, std::memory_order_release); }

    // ---- control thread: sources ----------------------------------------------------------------------------------------
    // inL/inR are device input channels (inR = -1 for mono). Returns an empty string on success.
    std::string setSourceInputs (int s, int inL, int inR)
    {
        if (! validSource (s)) return "bad source";
        if (inL < 0 || inL >= 64 || inR < -1 || inR >= 64) return "bad input channel";
        src[s].inL.store (inL);
        src[s].inR.store (inR);
        return {};
    }
    void setSourceMode (int s, Mode m) { if (validSource (s)) src[s].mode.store ((uint8_t) m); }
    void setSourceArmed (int s, bool on) { if (validSource (s)) src[s].armed.store (on); }
    void setSourceGain (int s, float g) { if (validSource (s)) src[s].gain.store (clampGain (g)); }
    void setSourcePan (int s, float p) { if (validSource (s)) src[s].pan.store (clampPan (p)); }
    void setSourceMainLevel (int s, float g) { if (validSource (s)) src[s].mainLevel.store (clampGain (g)); }
    Mode sourceMode (int s) const { return validSource (s) ? (Mode) src[s].mode.load() : Mode::Off; }
    bool sourceMonitoring (int s) const { return validSource (s) && isMonitoring (src[s]); }
    int sourceInputL (int s) const { return validSource (s) ? src[s].inL.load() : -1; }
    // true while at least one source is monitoring: the callback skips process() entirely otherwise (zero cost when unused)
    bool anyMonitoring() const
    {
        for (int s = 0; s < kMaxSources; ++s) if (isMonitoring (src[s])) return true;
        return talkbackActive();
    }
    // true when a monitoring source feeds the main bus or an assigned cue (the "monitoring to speakers" warning input)
    bool anyCueOutput() const
    {
        for (int c = 0; c < kMaxCues; ++c) if (cue[c].outL.load() >= 0) return true;
        return false;
    }

    // ---- control thread: cue mixes --------------------------------------------------------------------------------------
    // outL/outR: device output channels of the headphone pair (-1 = the cue has no output and is silent).
    std::string setCueOutputs (int c, int outL, int outR)
    {
        if (! validCue (c)) return "bad cue";
        if (outL < -1 || outL >= 64 || outR < -1 || outR >= 64) return "bad output channel";
        if ((outL < 0) != (outR < 0)) return "a cue needs both output channels or none";
        cue[c].outL.store (outL);
        cue[c].outR.store (outR);
        return {};
    }
    void setCueLevel (int c, float g) { if (validCue (c)) cue[c].level.store (clampGain (g)); }
    void setCueMute (int c, bool m) { if (validCue (c)) cue[c].mute.store (m); }
    // Hearing-protection limiter: ceiling in dBFS (<= 0). Off by default for a cue; on (-6 dB) when enabled without a value.
    void setCueLimiter (int c, bool on, float ceilingDb = -6.0f)
    {
        if (! validCue (c)) return;
        cue[c].limiterCeil.store (std::isfinite (ceilingDb) ? dbToGain (std::min (0.0f, std::max (-60.0f, ceilingDb))) : dbToGain (-6.0f));
        cue[c].limiter.store (on);
    }
    void setSend (int c, int s, float level, bool post, bool mute, bool followPan, float pan)
    {
        if (! validCue (c) || ! validSource (s)) return;
        Send& sd = cue[c].send[s];
        sd.level.store (clampGain (level));
        sd.post.store (post);
        sd.mute.store (mute);
        sd.followPan.store (followPan);
        sd.pan.store (clampPan (pan));
    }

    // ---- control thread: talkback ---------------------------------------------------------------------------------------
    std::string setTalkback (int inputChannel, float level, bool latch, bool autoDim, float dimDb, uint32_t cueMask)
    {
        if (inputChannel < -1 || inputChannel >= 64) return "bad input channel";
        tb.input.store (inputChannel);
        tb.level.store (clampGain (level));
        tb.latch.store (latch);
        tb.autoDim.store (autoDim);
        tb.dimGain.store (dbToGain (std::min (0.0f, std::max (-60.0f, std::isfinite (dimDb) ? dimDb : -20.0f))));
        tb.cueMask.store (cueMask & ((1u << kMaxCues) - 1u));
        return {};
    }
    // Momentary: press = true, release = false. Latch: each press toggles, release is ignored.
    void talkbackButton (bool down)
    {
        if (tb.latch.load()) { if (down) tb.latched.store (! tb.latched.load()); }
        else tb.held.store (down);
    }
    bool talkbackActive() const { return tb.input.load() >= 0 && (tb.latch.load() ? tb.latched.load() : tb.held.load()); }

    // ---- control thread: monitor section (MX-2g; mirrors src/shared/monitorSection.ts resolveMonitorOutput) --------------------
    // gain = linear speaker gain (selected set trim x dim, 0 when muted), mono = fold L/R. Applied by applySection() to the whole
    // speaker signal (song playback + monitor bus + solo bus), never to cues, bounces, captures or exports. Gain changes ramp over
    // ~5 ms so a dim/mute never clicks.
    void setMonitorSection (float gain, bool mono)
    {
        secGain.store (std::isfinite (gain) ? std::min (kMaxMonGain, std::max (0.0f, gain)) : 1.0f);
        secMono.store (mono);
    }

    // ---- control thread: warnings ---------------------------------------------------------------------------------------
    // Reasons to tell the user before monitoring: input and output on one device (speakers + live mic), or a monitored source
    // that reaches main speakers while it is also a talkback/recording mic. Informational: nothing is blocked.
    static std::vector<std::string> warnings (bool inputOutputSameDevice, bool monitoringToSpeakers, bool micIsMonitored)
    {
        std::vector<std::string> w;
        if (inputOutputSameDevice) w.push_back ("Input and output share one device: monitoring adds its latency to the direct path.");
        if (monitoringToSpeakers && micIsMonitored) w.push_back ("A monitored microphone feeds speakers: this can cause feedback. Use headphones or lower the level.");
        return w;
    }

    // ---- audio thread ---------------------------------------------------------------------------------------------------
    // in: device input channels. out: device output channels (cue pairs are ADDED to them). mainL/mainR: the main monitor bus
    // (added to; dimmed while talkback auto-dim is active). No allocation, no lock.
    // The engine calls it twice per block: first with out == nullptr and the main bus (before the device write), then with
    // mainL == nullptr and the device outputs (cue pairs are added after the write loop); one call with both also works.
    // soloL/soloR (MX-2i cp1c, optional): the engine's AFL/PFL solo bus. It joins the main monitor bus at unity; the speaker section
    // (gain, mono check) reaches it through applySection() like the rest of the speaker signal; cues are never touched by it.
    void process (const float* const* in, int nIn, int n, float* const* out, int nOut, float* mainL, float* mainR,
                  const float* soloL = nullptr, const float* soloR = nullptr)
    {
        const bool tbOn = talkbackActive();
        const float dimTarget = (tbOn && tb.autoDim.load (std::memory_order_relaxed)) ? tb.dimGain.load (std::memory_order_relaxed) : 1.0f;
        const float step = 1.0f / 240.0f; // about 5 ms ramp at 48 kHz: a dim never clicks
        const float* fbMic = nullptr; // MX-2i cp2: the monitored microphone that reaches the speakers (first one)
        for (int s = 0; s < kMaxSources; ++s)
        {
            Source& so = src[s];
            if (! isMonitoring (so)) continue;
            const float* a = chan (in, nIn, so.inL.load (std::memory_order_relaxed));
            const int rch = so.inR.load (std::memory_order_relaxed);
            const float* b = rch >= 0 ? chan (in, nIn, rch) : a; // mono: the same channel both sides
            if (a == nullptr && b == nullptr) continue;
            const float g = so.gain.load (std::memory_order_relaxed);
            const float pan = so.pan.load (std::memory_order_relaxed);
            // main bus (dim applied below, per sample)
            if (mainL != nullptr && mainR != nullptr)
            {
                const float ml = so.mainLevel.load (std::memory_order_relaxed);
                float pl, pr; panGains (pan, pl, pr);
                float d = dim;
                if (fbMic == nullptr && a != nullptr && ml > 0.0f) fbMic = a;
                for (int i = 0; i < n; ++i)
                {
                    d += std::max (-step, std::min (step, dimTarget - d));
                    mainL[i] += (a ? a[i] : 0.0f) * pl * g * ml * d;
                    mainR[i] += (b ? b[i] : 0.0f) * pr * g * ml * d;
                }
            }
            for (int c = 0; c < kMaxCues; ++c)
                sendToCue (c, s, a, b, g, pan, n, out, nOut);
        }
        if (mainL != nullptr && mainR != nullptr && soloL != nullptr && soloR != nullptr)
            for (int i = 0; i < n; ++i) { mainL[i] += soloL[i]; mainR[i] += soloR[i]; }
        if (mainL != nullptr && mainR != nullptr) // the main-bus pass owns the dim ramp: a cue-only pass (mainL == nullptr) leaves it alone
        {
            dim += std::max (-step * (float) n, std::min (step * (float) n, dimTarget - dim)); // advance once per block (sources share it)
            if (dim == dimTarget || std::abs (dimTarget - dim) < 1e-6f) dim = dimTarget;
            if (fbReset.exchange (false, std::memory_order_acq_rel)) fb.reset();
            if (fbMic != nullptr)
            {
                if (fb.feed (fbMic, mainL, n)) fbTripped.store (true, std::memory_order_release);
            }
            else fb.reset(); // nothing monitored to the speakers: no loop to watch
        }
        // talkback: mic -> chosen cues; then limiter per cue
        const int tch = tb.input.load (std::memory_order_relaxed);
        const float* mic = (tbOn && tch >= 0) ? chan (in, nIn, tch) : nullptr;
        const float tl = tb.level.load (std::memory_order_relaxed);
        const uint32_t mask = tb.cueMask.load (std::memory_order_relaxed);
        for (int c = 0; c < kMaxCues; ++c)
        {
            Cue& q = cue[c];
            float* l = outChan (out, nOut, q.outL.load (std::memory_order_relaxed));
            float* r = outChan (out, nOut, q.outR.load (std::memory_order_relaxed));
            if (l == nullptr || r == nullptr) continue;
            if (mic != nullptr && (mask & (1u << c)) != 0 && ! q.mute.load (std::memory_order_relaxed))
            {
                const float lv = q.level.load (std::memory_order_relaxed);
                for (int i = 0; i < n; ++i) { const float v = mic[i] * tl * lv; l[i] += v; r[i] += v; }
            }
            if (q.limiter.load (std::memory_order_relaxed)) limit (q, l, r, n);
        }
    }

    // Audio thread, once per chunk, after process()'s main-bus pass and before the device write / speaker stage: applies the speaker
    // section (trim x dim, mute = 0, feedback auto-mute = 0, mono check) to the whole speaker signal l/r in place (n frames). The
    // caller passes it only the speaker copy: bounce, capture and export taps are taken before it, cues are added after it.
    // At the default section (gain 1, stereo, nothing ramping) it returns without touching a sample, so the output stays
    // bit-identical. Gain ramps ~5 ms at 48 kHz; the mono switch is instant. No allocation, no lock.
    void applySection (float* l, float* r, int n) noexcept
    {
        const float target = effectiveSecGain();
        const bool mono = secMono.load (std::memory_order_relaxed);
        if (! mono && target == 1.0f && secCur == 1.0f) return;
        const float step = 1.0f / 240.0f;
        float sg = secCur;
        for (int i = 0; i < n; ++i)
        {
            sg += std::max (-step, std::min (step, target - sg));
            float xl = l[i], xr = r[i];
            if (mono) xl = xr = 0.5f * (xl + xr);
            l[i] = xl * sg;
            r[i] = xr * sg;
        }
        secCur = std::abs (target - sg) < 1e-6f ? target : sg;
    }

private:
    struct Send
    {
        std::atomic<float> level { 0.0f };
        std::atomic<bool> post { true }, mute { false }, followPan { true };
        std::atomic<float> pan { 0.0f };
    };
    struct Source
    {
        std::atomic<int> inL { -1 }, inR { -1 };
        std::atomic<uint8_t> mode { (uint8_t) Mode::Off };
        std::atomic<bool> armed { false };
        std::atomic<float> gain { 1.0f }, pan { 0.0f }, mainLevel { 1.0f };
    };
    struct Cue
    {
        std::atomic<int> outL { -1 }, outR { -1 };
        std::atomic<float> level { 1.0f };
        std::atomic<bool> mute { false }, limiter { false };
        std::atomic<float> limiterCeil { 0.5f };
        Send send[kMaxSources];
        float limGain = 1.0f; // audio thread only
    };
    struct Talkback
    {
        std::atomic<int> input { -1 };
        std::atomic<float> level { 1.0f }, dimGain { 0.1f };
        std::atomic<bool> latch { false }, autoDim { true }, held { false }, latched { false };
        std::atomic<uint32_t> cueMask { 0 };
    };

    static bool validSource (int s) { return s >= 0 && s < kMaxSources; }
    static bool validCue (int c) { return c >= 0 && c < kMaxCues; }
    static const float* chan (const float* const* in, int nIn, int ch) { return (in != nullptr && ch >= 0 && ch < nIn) ? in[ch] : nullptr; }
    static float* outChan (float* const* out, int nOut, int ch) { return (out != nullptr && ch >= 0 && ch < nOut) ? out[ch] : nullptr; }

    static bool isMonitoring (const Source& s)
    {
        const auto m = (Mode) s.mode.load (std::memory_order_relaxed);
        return m == Mode::Manual || (m == Mode::Auto && s.armed.load (std::memory_order_relaxed));
    }

    // One source into one cue mix: send level x (post: fader gain) x cue level, balance by the send pan (or the source pan).
    void sendToCue (int c, int s, const float* a, const float* b, float g, float srcPan, int n, float* const* out, int nOut)
    {
        Cue& q = cue[c];
        const Send& sd = q.send[s];
        if (q.mute.load (std::memory_order_relaxed) || sd.mute.load (std::memory_order_relaxed)) return;
        float* l = outChan (out, nOut, q.outL.load (std::memory_order_relaxed));
        float* r = outChan (out, nOut, q.outR.load (std::memory_order_relaxed));
        const float lv = sd.level.load (std::memory_order_relaxed);
        if (l == nullptr || r == nullptr || lv == 0.0f) return;
        const float k = lv * q.level.load (std::memory_order_relaxed) * (sd.post.load (std::memory_order_relaxed) ? g : 1.0f);
        float pl, pr;
        panGains (sd.followPan.load (std::memory_order_relaxed) ? srcPan : sd.pan.load (std::memory_order_relaxed), pl, pr);
        for (int i = 0; i < n; ++i)
        {
            l[i] += (a ? a[i] : 0.0f) * k * pl;
            r[i] += (b ? b[i] : 0.0f) * k * pr;
        }
    }

    // Peak limiter: instant attack on the louder channel, ~100 ms release; never louder than the ceiling.
    static void limit (Cue& q, float* l, float* r, int n)
    {
        const float ceil = q.limiterCeil.load (std::memory_order_relaxed);
        const float rel = 1.0f / 4800.0f;
        float g = q.limGain;
        for (int i = 0; i < n; ++i)
        {
            const float pk = std::max (std::abs (l[i]), std::abs (r[i]));
            const float need = pk > ceil ? ceil / pk : 1.0f; // the gain this sample allows
            if (need < g) g = need; else g = std::min (need, g + rel);
            l[i] *= g; r[i] *= g;
        }
        q.limGain = g;
    }

    // Speaker section gain with the feedback auto-mute applied (a tripped loop silences the main monitor bus; cues are untouched).
    float effectiveSecGain() const
    {
        if (fbAutoMute.load (std::memory_order_relaxed) && fbTripped.load (std::memory_order_acquire)) return 0.0f;
        return secGain.load (std::memory_order_relaxed);
    }

    FeedbackGuard fb; // audio thread only
    std::atomic<bool> fbAutoMute { true }, fbTripped { false }, fbReset { false };
    Source src[kMaxSources];
    Cue cue[kMaxCues];
    Talkback tb;
    float dim = 1.0f; // audio thread only
    std::atomic<float> secGain { 1.0f };
    std::atomic<bool> secMono { false };
    float secCur = 1.0f; // audio thread only
};
} // namespace mmmon
