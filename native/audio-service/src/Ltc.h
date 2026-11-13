#pragma once
// ST6b: SMPTE 12M linear timecode (LTC) as audio. JUCE-free, plain C++17, RT-safe: no allocation, locks or IO
// after configure(); every buffer is fixed-size. Encoder: sample-accurate biphase-mark generation from an exact
// rational phase accumulator (23.976 / 24 / 25 / 29.97 DF + NDF / 30, user bits, optional varispeed for fixtures).
// Decoder: level-independent Schmitt edge detector + adaptive bit-period tracker; decodes forward and reverse,
// +/-10 % speed and recovers after dropouts. Position semantics: a decoded frame's timecode is valid at the start
// of its bit 0 (`tcSample`, absolute input sample position, fractional).
#include <cmath>
#include <cstdint>

namespace mm::ltc {

struct Rate { int32_t num; int32_t den; int32_t nominal; bool drop; };

/** Rate ids shared with src/shared/music/ltc.ts: 0 23.976, 1 24, 2 25, 3 29.97 DF, 4 29.97 NDF, 5 30. */
inline bool rateFromId (int id, Rate& out) noexcept
{
    static constexpr Rate table[] = { { 24000, 1001, 24, false }, { 24, 1, 24, false }, { 25, 1, 25, false },
                                      { 30000, 1001, 30, true }, { 30000, 1001, 30, false }, { 30, 1, 30, false } };
    if (id < 0 || id > 5) return false;
    out = table[id];
    return true;
}

struct Tc { int32_t hours = 0, minutes = 0, seconds = 0, frames = 0; };

inline bool operator== (const Tc& a, const Tc& b) noexcept
{ return a.hours == b.hours && a.minutes == b.minutes && a.seconds == b.seconds && a.frames == b.frames; }

/** Frame count since 00:00:00:00 (drop-frame aware). */
inline int64_t tcToFrames (const Tc& tc, const Rate& r) noexcept
{
    const int64_t total = ((int64_t) tc.hours * 3600 + tc.minutes * 60 + tc.seconds) * r.nominal + tc.frames;
    if (! r.drop) return total;
    const int64_t mins = (int64_t) tc.hours * 60 + tc.minutes;
    return total - 2 * (mins - mins / 10);
}

inline int64_t framesPerDay (const Rate& r) noexcept { return tcToFrames (Tc { 24, 0, 0, 0 }, r); }

/** Timecode for a frame count; wraps at 24 h. */
inline Tc framesToTc (int64_t frames, const Rate& r) noexcept
{
    const int64_t day = framesPerDay (r);
    int64_t f = frames % day;
    if (f < 0) f += day;
    if (r.drop)
    {
        const int64_t per10 = 17982, d = f / per10, m = f % per10;
        f += 18 * d + (m > 1 ? 2 * ((m - 2) / 1798) : 0);
    }
    const int64_t fps = r.nominal;
    return Tc { (int32_t) ((f / (fps * 3600)) % 24), (int32_t) ((f / (fps * 60)) % 60), (int32_t) ((f / fps) % 60), (int32_t) (f % fps) };
}

struct Frame { Tc tc; uint32_t userBits = 0; bool drop = false; bool color = false; };

/** Sync word, bits 64..79 in transmission order. */
static constexpr uint8_t kSync[16] = { 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1 };

inline void putBits (uint8_t* b, int at, int n, uint32_t v) noexcept { for (int i = 0; i < n; ++i) b[at + i] = (uint8_t) ((v >> i) & 1u); }
inline uint32_t getBits (const uint8_t* b, int at, int n) noexcept
{
    uint32_t v = 0;
    for (int i = 0; i < n; ++i) v |= (uint32_t) (b[at + i] & 1u) << i;
    return v;
}

/** The polarity-correction bit: 59 at 25 fps, 27 otherwise (SMPTE 12M / EBU). */
inline int polarityBit (const Rate& r) noexcept { return r.nominal == 25 ? 59 : 27; }

inline void packFrame (const Frame& f, const Rate& r, uint8_t b[80]) noexcept
{
    for (int i = 0; i < 80; ++i) b[i] = 0;
    putBits (b, 0, 4, (uint32_t) (f.tc.frames % 10));
    putBits (b, 8, 2, (uint32_t) (f.tc.frames / 10));
    b[10] = (uint8_t) (r.drop ? 1 : 0);
    b[11] = (uint8_t) (f.color ? 1 : 0);
    putBits (b, 16, 4, (uint32_t) (f.tc.seconds % 10));
    putBits (b, 24, 3, (uint32_t) (f.tc.seconds / 10));
    putBits (b, 32, 4, (uint32_t) (f.tc.minutes % 10));
    putBits (b, 40, 3, (uint32_t) (f.tc.minutes / 10));
    putBits (b, 48, 4, (uint32_t) (f.tc.hours % 10));
    putBits (b, 56, 2, (uint32_t) (f.tc.hours / 10));
    for (int g = 0; g < 8; ++g) putBits (b, 4 + 8 * g, 4, (f.userBits >> (4 * g)) & 0xfu);
    for (int i = 0; i < 16; ++i) b[64 + i] = kSync[i];
    int ones = 0;
    for (int i = 0; i < 80; ++i) ones += b[i];
    b[polarityBit (r)] = (uint8_t) (ones & 1); // even number of ones: every frame starts with the same edge polarity
}

/** Validates BCD ranges; `parityOk` reports whether the frame has an even number of ones. */
inline bool unpackFrame (const uint8_t b[80], Frame& out, bool& parityOk) noexcept
{
    for (int i = 0; i < 16; ++i) if (b[64 + i] != kSync[i]) return false;
    const uint32_t fu = getBits (b, 0, 4), ft = getBits (b, 8, 2), su = getBits (b, 16, 4), st = getBits (b, 24, 3);
    const uint32_t mu = getBits (b, 32, 4), mt = getBits (b, 40, 3), hu = getBits (b, 48, 4), ht = getBits (b, 56, 2);
    if (fu > 9 || su > 9 || mu > 9 || hu > 9 || st > 5 || mt > 5) return false;
    const Tc tc { (int32_t) (ht * 10 + hu), (int32_t) (mt * 10 + mu), (int32_t) (st * 10 + su), (int32_t) (ft * 10 + fu) };
    if (tc.hours > 23 || tc.frames > 29) return false;
    out.tc = tc;
    out.drop = b[10] != 0;
    out.color = b[11] != 0;
    out.userBits = 0;
    for (int g = 0; g < 8; ++g) out.userBits |= getBits (b, 4 + 8 * g, 4) << (4 * g);
    int ones = 0;
    for (int i = 0; i < 80; ++i) ones += b[i];
    parityOk = (ones & 1) == 0;
    return true;
}

/**
 * Generator. Output sample s is the average of the ideal +/-1 biphase level over [s, s+1), so edges land with
 * sub-sample accuracy (one-sample rise, inside SMPTE's 25 +/- 5 us at 48 kHz). Frame k starts exactly at
 * k * 160 * den / inc samples after the locate point.
 */
class Encoder
{
public:
    /** `speedPpm` 1'000'000 = nominal; other values are for varispeed fixtures. */
    void configure (int32_t sampleRate, const Rate& rate, float amplitude = 0.5f, int32_t speedPpm = 1000000) noexcept
    {
        rate_ = rate;
        amp_ = amplitude;
        inc_ = (int64_t) 160 * rate.num * speedPpm;
        den_ = (int64_t) sampleRate * rate.den * 1000000;
    }

    /** Next sample is `phase` (0..1) into frame `frameNo` (frame count since midnight). */
    void locate (int64_t frameNo, double phase, uint32_t userBits) noexcept
    {
        frame_ = frameNo;
        userBits_ = userBits;
        if (phase < 0) phase = 0;
        if (phase >= 1) phase = 0.999999;
        const double hb = phase * 160.0;
        halfBit_ = (int32_t) hb;
        rem_ = (int64_t) ((hb - halfBit_) * (double) den_);
        level_ = 1.f;
        framesStarted_ = 0;
        pack();
    }

    void setUserBits (uint32_t ub) noexcept { userBits_ = ub; }

    void render (float* out, int n) noexcept
    {
        for (int i = 0; i < n; ++i)
        {
            rem_ += inc_;
            float v = level_;
            if (rem_ >= den_)
            {
                rem_ -= den_;
                const float after = (float) ((double) rem_ / (double) inc_);
                if (++halfBit_ == 160) { halfBit_ = 0; ++frame_; ++framesStarted_; pack(); }
                const bool toggle = (halfBit_ & 1) == 0 || bits_[halfBit_ >> 1] != 0;
                const float old = level_;
                if (toggle) level_ = -level_;
                v = old * (1.f - after) + level_ * after;
            }
            out[i] = v * amp_;
        }
    }

    /** Frame count of the frame being transmitted now. */
    int64_t frame() const noexcept { return frame_; }
    int64_t framesStarted() const noexcept { return framesStarted_; }
    /** Exact frame length in samples at the configured speed. */
    double frameSamples() const noexcept { return 160.0 * (double) den_ / (double) inc_; }

private:
    void pack() noexcept
    {
        Frame f;
        f.tc = framesToTc (frame_, rate_);
        f.userBits = userBits_;
        packFrame (f, rate_, bits_);
    }

    Rate rate_ { 30, 1, 30, false };
    float amp_ = 0.5f, level_ = 1.f;
    int64_t inc_ = 1, den_ = 1, rem_ = 0, frame_ = 0, framesStarted_ = 0;
    int32_t halfBit_ = 0;
    uint32_t userBits_ = 0;
    uint8_t bits_[80] {};
};

struct Decoded
{
    Frame frame;
    int8_t dir = 1;          // +1 forward, -1 reverse
    bool parityOk = true;
    double tcSample = 0;     // absolute input position where the frame's bit 0 starts (timecode valid here)
    double frameSamples = 0; // measured frame length (speed estimate)
};

class Decoder
{
public:
    void configure (double sampleRate) noexcept
    {
        sr_ = sampleRate;
        minP_ = sampleRate / (80.0 * 36.0);
        maxP_ = sampleRate / (80.0 * 19.0);
        decay_ = (float) std::exp (-1.0 / (0.1 * sampleRate));
        period_ = sampleRate / (80.0 * 27.0);
        reset();
    }

    void reset() noexcept
    {
        count_ = 0; head_ = 0; pending_ = false; haveEdge_ = false; state_ = 0; env_ = 0; p1_ = 0; p2_ = 0;
    }

    /** Feeds `n` samples whose first sample has absolute position `pos0`. Writes up to `cap` frames; returns count. */
    int process (const float* in, int n, int64_t pos0, Decoded* out, int cap) noexcept
    {
        int produced = 0;
        for (int i = 0; i < n; ++i)
        {
            const float x = in[i];
            const float ax = std::fabs (x);
            env_ = ax > env_ ? ax : env_ * decay_;
            const float th = env_ * 0.25f > kFloor ? env_ * 0.25f : kFloor;
            int s = state_;
            if (state_ <= 0 && x > th) s = 1;
            else if (state_ >= 0 && x < -th) s = -1;
            if (s != state_)
            {
                const bool first = state_ == 0;
                state_ = s;
                if (! first) onEdge (crossing (x, pos0 + i), out, cap, produced);
            }
            p2_ = p1_;
            p1_ = x;
        }
        return produced;
    }

    double bitPeriod() const noexcept { return period_; }
    uint32_t errors() const noexcept { return errors_; }
    uint32_t dropouts() const noexcept { return dropouts_; }
    uint32_t overflow() const noexcept { return overflow_; }

private:
    static constexpr float kFloor = 0.001f; // about -60 dBFS: quieter input is treated as silence

    double crossing (float x, int64_t i) const noexcept
    {
        if ((p1_ > 0) != (x > 0) && p1_ != x) return (double) (i - 1) + (double) p1_ / (double) (p1_ - x);
        if ((p2_ > 0) != (p1_ > 0) && p2_ != p1_) return (double) (i - 2) + (double) p2_ / (double) (p2_ - p1_);
        return (double) (i - 1);
    }

    void adapt (double full) noexcept
    {
        period_ += 0.25 * (full - period_);
        if (period_ < minP_) period_ = minP_;
        if (period_ > maxP_) period_ = maxP_;
    }

    void onEdge (double pos, Decoded* out, int cap, int& produced) noexcept
    {
        if (! haveEdge_) { haveEdge_ = true; last_ = pos; return; }
        const double iv = pos - last_, start = last_;
        last_ = pos;
        if (iv > period_ * 3.5) { ++dropouts_; count_ = 0; pending_ = false; return; }
        if (iv < period_ * 0.2) { ++errors_; count_ = 0; pending_ = false; return; }
        if (iv < period_ * 0.75)
        {
            if (! pending_) { pending_ = true; pendStart_ = start; pendIv_ = iv; return; }
            pending_ = false;
            adapt (pendIv_ + iv);
            push (1, pendStart_, pos, out, cap, produced);
            return;
        }
        if (pending_) { pending_ = false; ++errors_; count_ = 0; }
        adapt (iv);
        push (0, start, pos, out, cap, produced);
    }

    uint8_t win (int j) const noexcept { return bits_[(head_ + j) % 80]; } // valid when count_ == 80 (oldest = head_)

    void push (uint8_t bit, double start, double end, Decoded* out, int cap, int& produced) noexcept
    {
        bits_[head_] = bit;
        start_[head_] = start;
        end_[head_] = end;
        head_ = (head_ + 1) % 80;
        if (count_ < 80) ++count_;
        if (count_ < 80) return;
        bool fwd = true, rev = true;
        for (int j = 0; j < 16 && (fwd || rev); ++j)
        {
            if (win (64 + j) != kSync[j]) fwd = false;
            if (win (j) != kSync[15 - j]) rev = false;
        }
        if (! fwd && ! rev) return;
        uint8_t b[80];
        for (int i = 0; i < 80; ++i) b[i] = fwd ? win (i) : win (79 - i);
        Decoded d;
        if (! unpackFrame (b, d.frame, d.parityOk)) { ++errors_; return; }
        const int oldest = head_, newest = (head_ + 79) % 80;
        d.dir = fwd ? 1 : -1;
        d.tcSample = fwd ? start_[oldest] : end_[newest];
        d.frameSamples = end_[newest] - start_[oldest];
        count_ = 0;
        if (produced < cap) out[produced++] = d;
        else ++overflow_;
    }

    double sr_ = 48000, minP_ = 1, maxP_ = 100, period_ = 22, last_ = 0, pendStart_ = 0, pendIv_ = 0;
    float decay_ = 0.999f, env_ = 0, p1_ = 0, p2_ = 0;
    int state_ = 0, count_ = 0, head_ = 0;
    bool pending_ = false, haveEdge_ = false;
    uint32_t errors_ = 0, dropouts_ = 0, overflow_ = 0;
    uint8_t bits_[80] {};
    double start_[80] {}, end_[80] {};
};

} // namespace mm::ltc
