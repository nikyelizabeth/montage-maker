#pragma once
// ST6b: LTC on the device callback. Reader: decodes one input channel (or the leader's own signal in loopback self-test)
// and queues frames with host timestamps for the TS chase engine (src/shared/music/timecodeChase.ts). Leader: writes LTC
// for the transport playhead (+ project start offset) on one output channel while the transport plays; silent when
// stopped. JUCE-free; the callback never allocates, locks or waits. Settings cross threads through a seqlock of relaxed
// atomics; frames through the bounded MPSC queue of MidiInputQueue.h (single consumer: the control thread).
#include "Ltc.h"
#include "MidiInputQueue.h"

#include <atomic>
#include <cstdint>

namespace mmltc
{
struct Event
{
    int32_t hours = 0, minutes = 0, seconds = 0, frames = 0;
    uint32_t userBits = 0;
    int8_t dir = 1;
    bool drop = false, parityOk = true;
    int64_t hostNs = 0;        // host time at which the frame's bit 0 entered the input (timecode valid here)
    float frameSamples = 0;    // measured frame length (speed estimate)
};

struct Settings
{
    bool reader = false, leader = false, loopback = false;
    int32_t readerChannel = 0, leaderChannel = 0, rateId = 5;
    uint32_t userBits = 0;
    float level = 0.25f;       // linear peak, about -12 dBFS
    int64_t offsetFrames = 0;  // timecode at timeline 0 (project start offset), frames since midnight
};

class Port
{
public:
    static constexpr int kScratch = 1024;

    // ------------------------------------------------------------------ control thread
    void setSampleRate (double sr) noexcept { sampleRate_.store (sr, std::memory_order_relaxed); bump(); }

    void set (const Settings& s) noexcept
    {
        gen_.fetch_add (1, std::memory_order_acq_rel); // odd: writing
        reader_.store (s.reader, std::memory_order_relaxed);
        leader_.store (s.leader, std::memory_order_relaxed);
        loopback_.store (s.loopback, std::memory_order_relaxed);
        readerCh_.store (s.readerChannel, std::memory_order_relaxed);
        leaderCh_.store (s.leaderChannel, std::memory_order_relaxed);
        rateId_.store (s.rateId, std::memory_order_relaxed);
        userBits_.store (s.userBits, std::memory_order_relaxed);
        level_.store (s.level, std::memory_order_relaxed);
        offset_.store (s.offsetFrames, std::memory_order_relaxed);
        gen_.fetch_add (1, std::memory_order_release); // even: published
        cfg_ = s;
    }
    const Settings& settings() const noexcept { return cfg_; } // control thread's copy
    bool pop (Event& e) noexcept { return events_.pop (e); }
    uint64_t decoded() const noexcept { return decoded_.load (std::memory_order_relaxed); }
    uint64_t dropped() const noexcept { return dropped_.load (std::memory_order_relaxed); }
    uint32_t errors() const noexcept { return errors_.load (std::memory_order_relaxed); }
    uint32_t dropouts() const noexcept { return dropouts_.load (std::memory_order_relaxed); }
    int64_t leaderFrame() const noexcept { return leaderFrame_.load (std::memory_order_relaxed); }
    bool leaderRunning() const noexcept { return leaderRunning_.load (std::memory_order_relaxed); }

    // ------------------------------------------------------------------ device callback
    /** One engine chunk: `off`/`m` inside the device buffers; `playheadEnd`/`playing` as published after rendering it;
     *  `chunkHostNs` = host time of the chunk's first sample. Overwrites the leader channel when the leader is on. */
    void process (const float* const* in, int nIn, float* const* out, int nOut, int off, int m,
                  int64_t playheadEnd, bool playing, int64_t chunkHostNs) noexcept
    {
        refresh();
        if (! rt_.reader && ! rt_.leader) { leaderRunning_.store (false, std::memory_order_relaxed); return; }
        for (int done = 0; done < m;)
        {
            const int k = (m - done) < kScratch ? (m - done) : kScratch;
            const int64_t ph0 = playheadEnd - (int64_t) (m - done);
            leaderChunk (out, nOut, off + done, k, ph0, playing);
            const float* src = nullptr;
            if (rt_.loopback) src = rt_.leader ? scratch_ : nullptr;
            else if (in != nullptr && rt_.readerChannel < nIn && in[rt_.readerChannel] != nullptr) src = in[rt_.readerChannel] + off + done;
            readerChunk (src, k, chunkHostNs + (int64_t) ((double) done * 1e9 / sr_));
            done += k;
        }
    }

private:
    void bump() noexcept { gen_.fetch_add (2, std::memory_order_release); }

    void refresh() noexcept
    {
        const uint32_t g = gen_.load (std::memory_order_acquire);
        if (g == seen_ || (g & 1u) != 0) return;
        Settings s;
        s.reader = reader_.load (std::memory_order_relaxed);
        s.leader = leader_.load (std::memory_order_relaxed);
        s.loopback = loopback_.load (std::memory_order_relaxed);
        s.readerChannel = readerCh_.load (std::memory_order_relaxed);
        s.leaderChannel = leaderCh_.load (std::memory_order_relaxed);
        s.rateId = rateId_.load (std::memory_order_relaxed);
        s.userBits = userBits_.load (std::memory_order_relaxed);
        s.level = level_.load (std::memory_order_relaxed);
        s.offsetFrames = offset_.load (std::memory_order_relaxed);
        const double sr = sampleRate_.load (std::memory_order_relaxed);
        if (gen_.load (std::memory_order_acquire) != g) return; // torn: retry next chunk
        seen_ = g;
        rt_ = s;
        sr_ = sr > 0 ? sr : 48000.0;
        if (! mm::ltc::rateFromId (s.rateId, rate_)) mm::ltc::rateFromId (5, rate_);
        enc_.configure ((int32_t) sr_, rate_, s.level);
        located_ = false;
        dec_.configure (sr_); // settings change: the reader relocks (a few frames)
        pos_ = 0;
    }

    void leaderChunk (float* const* out, int nOut, int at, int k, int64_t ph0, bool playing) noexcept
    {
        if (! rt_.leader) return;
        if (! playing)
        {
            for (int i = 0; i < k; ++i) scratch_[i] = 0.f;
            located_ = false;
            leaderRunning_.store (false, std::memory_order_relaxed);
        }
        else
        {
            if (! located_ || ph0 != expect_)
            {
                // Timeline sample -> frame count since midnight (+ start offset); the encoder starts mid-frame if needed.
                const double x = (double) ph0 / sr_ * (double) rate_.num / (double) rate_.den;
                const double base = x < 0 ? 0.0 : x;
                const int64_t whole = (int64_t) base;
                enc_.locate (whole + rt_.offsetFrames, base - (double) whole, rt_.userBits);
                located_ = true;
            }
            enc_.render (scratch_, k);
            expect_ = ph0 + k;
            leaderFrame_.store (enc_.frame(), std::memory_order_relaxed);
            leaderRunning_.store (true, std::memory_order_relaxed);
        }
        if (out != nullptr && rt_.leaderChannel < nOut && out[rt_.leaderChannel] != nullptr)
            for (int i = 0; i < k; ++i) out[rt_.leaderChannel][at + i] = scratch_[i];
    }

    void readerChunk (const float* src, int k, int64_t hostNs0) noexcept
    {
        if (! rt_.reader) return;
        if (src == nullptr) { dec_.reset(); pos_ += k; return; }
        mm::ltc::Decoded d[8];
        const int got = dec_.process (src, k, pos_, d, 8);
        for (int i = 0; i < got; ++i)
        {
            Event e;
            e.hours = d[i].frame.tc.hours; e.minutes = d[i].frame.tc.minutes; e.seconds = d[i].frame.tc.seconds; e.frames = d[i].frame.tc.frames;
            e.userBits = d[i].frame.userBits; e.dir = d[i].dir; e.drop = d[i].frame.drop; e.parityOk = d[i].parityOk;
            e.hostNs = hostNs0 + (int64_t) ((d[i].tcSample - (double) pos_) * 1e9 / sr_);
            e.frameSamples = (float) d[i].frameSamples;
            if (events_.push (e)) decoded_.fetch_add (1, std::memory_order_relaxed);
            else dropped_.fetch_add (1, std::memory_order_relaxed);
        }
        pos_ += k;
        errors_.store (dec_.errors(), std::memory_order_relaxed);
        dropouts_.store (dec_.dropouts(), std::memory_order_relaxed);
    }

    // settings (seqlock)
    std::atomic<uint32_t> gen_ { 0 };
    std::atomic<bool> reader_ { false }, leader_ { false }, loopback_ { false };
    std::atomic<int32_t> readerCh_ { 0 }, leaderCh_ { 0 }, rateId_ { 5 };
    std::atomic<uint32_t> userBits_ { 0 };
    std::atomic<float> level_ { 0.25f };
    std::atomic<int64_t> offset_ { 0 };
    std::atomic<double> sampleRate_ { 48000.0 };
    Settings cfg_;

    // callback-thread state
    uint32_t seen_ = 0;
    Settings rt_;
    double sr_ = 48000.0;
    mm::ltc::Rate rate_ { 30, 1, 30, false };
    mm::ltc::Encoder enc_;
    mm::ltc::Decoder dec_;
    bool located_ = false;
    int64_t expect_ = 0, pos_ = 0;
    float scratch_[kScratch] {};

    // results
    mmmidi::InputQueue<Event, 256> events_;
    std::atomic<uint64_t> decoded_ { 0 }, dropped_ { 0 };
    std::atomic<uint32_t> errors_ { 0 }, dropouts_ { 0 };
    std::atomic<int64_t> leaderFrame_ { 0 };
    std::atomic<bool> leaderRunning_ { false };
};
}
