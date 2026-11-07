// Native instrument host (DAW-D8c). Main.cpp links it (checkpoint 2b) but DORMANT: nothing publishes a host
// until the authenticated instrumentPrepare/Activate path (checkpoint 4); no protocol/UI includes it.
// ONE SourceHost is the single Handoff consumer/global-clock owner for a device span: dispatch()
// runs once per span BEFORE rt.render and fans events out by track to fixed mailboxes.
// Sources never touch the Handoff. Live mode is transport independent (locate/loop/stop splits
// inside RtEngine neither re-dispatch nor kill live notes); the immutable-score PolySynthSource
// is a different mode and is never mixed with this one. Generation checks are detection only.
#pragma once
#include "PolySynthSource.h"
#include <chrono>
#include <thread>

namespace mmsynth
{
constexpr size_t kHostMaxSources = 8;
constexpr uint32_t kMailboxCapacity = 256; // power of two

struct HostShared
{
    std::atomic<bool> silenced { false }; // set by retire() (control) or a refused/stale owner (callback)
    int64_t spanStart = 0, spanEnd = 0;   // audio thread only: the single device span being rendered
    std::atomic<uint64_t> routed { 0 }, unknownTrack { 0 }, unsupported { 0 }, lateEvents { 0 }, refusals { 0 }, dispatches { 0 };
};

class LiveSynthSource final : public mmrt::MonoSource
{
    friend class SourceHost;
    struct Slot { int64_t at = 0; mmmidi::Event event; };
    const std::shared_ptr<HostShared> shared;
    const uint32_t track;
    PolySynth synth;
    std::array<float, mmrt::kMaxBlock> right {};
    std::array<Slot, kMailboxCapacity> box {};
    uint32_t head = 0, tail = 0; // audio thread only (dispatch and render share the callback)
    int64_t nextOutput = 0;
    bool observed = false;
    SourceState state = SourceState::Ready;

    LiveSynthSource (mmrt::Engine& engine, std::shared_ptr<HostShared> s, uint32_t t)
        : MonoSource (engine.monoSourceOwner(), engine.sampleRate()), shared (std::move (s)), track (t) {}
    bool fail (SourceState reason, float* output, int n) noexcept
    {
        state = reason; synth.cancel(); head = tail = 0; std::fill_n (output, n, 0.0f); return false;
    }
    bool push (int64_t at, const mmmidi::Event& e) noexcept
    {
        if (state != SourceState::Ready && state != SourceState::Playing) return false;
        if (tail - head == kMailboxCapacity) { state = SourceState::MailboxOverflow; synth.cancel(); head = tail = 0; return false; }
        box[tail++ & (kMailboxCapacity - 1)] = { at, e };
        return true;
    }
    void panic (SourceState reason) noexcept { if (state == SourceState::Ready || state == SourceState::Playing) state = reason; synth.cancel(); head = tail = 0; }
    // Authorized funnel cancel: silence, clear mailbox and bind the new generation without latching.
    void rebind (uint64_t generation) noexcept
    {
        head = tail = 0;
        if ((state == SourceState::Ready || state == SourceState::Playing) && ! synth.rebind (generation)) state = SourceState::DspRefused;
    }
public:
    SourceState sourceState() const noexcept { return state; }
    size_t activeVoices() const noexcept { return synth.activeVoices(); }
    bool renderMono (float* output, int n, const mmrt::MonoSourceContext& context) noexcept override
    {
        if (! output || n <= 0 || n > mmrt::kMaxBlock) return false;
        if (state != SourceState::Ready && state != SourceState::Playing) { std::fill_n (output, n, 0.0f); return false; }
        if (shared->silenced.load (std::memory_order_acquire)) return fail (SourceState::HostMuted, output, n);
        if (context.sampleRate != preparedSampleRate) return fail (SourceState::RateChanged, output, n);
        // Render must lie inside the span dispatch() consumed: Handoff clock and engine output clock are locked.
        if (context.outputSample < shared->spanStart || context.outputSample > shared->spanEnd - n
            || (observed && context.outputSample != nextOutput)) return fail (SourceState::ClockMismatch, output, n);
        observed = true; nextOutput = context.outputSample + n; state = SourceState::Playing;
        int done = 0;
        while (head != tail && box[head & (kMailboxCapacity - 1)].at < context.outputSample + n)
        {
            const auto slot = box[head++ & (kMailboxCapacity - 1)];
            int offset = 0;
            if (slot.at < context.outputSample) shared->lateEvents.fetch_add (1, std::memory_order_relaxed); // apply-and-count
            else offset = int (slot.at - context.outputSample);
            if (offset > done && ! synth.renderSamples (output + done, right.data() + done, offset - done)) return fail (SourceState::DspRefused, output, n);
            done = std::max (done, offset);
            if (! synth.apply (slot.event)) return fail (SourceState::DspRefused, output, n);
        }
        if (done < n && ! synth.renderSamples (output + done, right.data() + done, n - done)) return fail (SourceState::DspRefused, output, n);
        if (shared->silenced.load (std::memory_order_acquire)) return fail (SourceState::HostMuted, output, n);
        return true;
    }
};

class SourceHost
{
    const std::shared_ptr<mmmidi::Handoff> handoff;
    std::atomic<uint64_t> expected;
    std::atomic<bool> transitioning { false }; // control side: funnel cancel in progress
    uint64_t bound = 0;                         // audio thread only: generation the sources are bound to
    mmrt::Engine& engine;
    const std::shared_ptr<HostShared> shared = std::make_shared<HostShared>();
    std::array<std::shared_ptr<LiveSynthSource>, kHostMaxSources> sources {};
    size_t count = 0;
    std::atomic<bool> active { false }, retired { false };
    SourceHost (mmrt::Engine& e, std::shared_ptr<mmmidi::Handoff> h, uint64_t g) : handoff (std::move (h)), expected (g), bound (g), engine (e) {}
public:
    // Control thread. The host must not outlive the engine; the caller owns both lifetimes.
    static std::shared_ptr<SourceHost> create (mmrt::Engine& engine, std::shared_ptr<mmmidi::Handoff> handoff, uint64_t generation, std::string& error)
    {
        error.clear();
        if (engine.monoSourceOwner() == 0) { error = "instrument sources unavailable"; return {}; }
        if (! handoff || generation == 0 || handoff->generation() != generation) { error = "invalid instrument generation"; return {}; }
        return std::shared_ptr<SourceHost> (new SourceHost (engine, std::move (handoff), generation));
    }
    // Control thread, before activate() only. The source array is immutable afterwards.
    std::shared_ptr<LiveSynthSource> addSource (uint32_t track, const Parameters& parameters, std::string& error)
    {
        error.clear();
        if (active.load() || retired.load()) { error = "host already active"; return {}; }
        if (track == 0 || count == kHostMaxSources) { error = "invalid or too many instrument tracks"; return {}; }
        for (size_t i = 0; i < count; ++i) if (sources[i]->track == track) { error = "duplicate instrument track"; return {}; }
        auto s = std::shared_ptr<LiveSynthSource> (new LiveSynthSource (engine, shared, track));
        if (! s->synth.prepare (track, expected.load (std::memory_order_acquire), engine.sampleRate(), parameters)) { error = "invalid instrument parameters or sample rate"; return {}; }
        sources[count++] = s;
        return s;
    }
    bool activate() noexcept { if (count == 0 || retired.load()) return false; active.store (true, std::memory_order_release); return true; }
    // Control thread: the ONLY authorized cancel path (Stop/locate all-off). Bumps the Handoff generation and
    // publishes it as the expected owner; the callback then panics and rebinds every source once, no latch.
    // A Handoff cancel from anywhere else leaves `expected` behind and latches the mute.
    uint64_t cancelMidi() noexcept
    {
        transitioning.store (true, std::memory_order_release);
        const auto next = handoff->cancel();
        expected.store (next, std::memory_order_release);
        transitioning.store (false, std::memory_order_release);
        return next;
    }
    // Control thread: mute latch. Sources go silent and panic at their next render; reclamation is by graph replacement.
    // After retire() dispatch() no longer touches the Handoff, so the queue/clock owner can be restored.
    void retire() noexcept { retired.store (true, std::memory_order_release); shared->silenced.store (true, std::memory_order_release); }
    // Audio thread, exactly once per device span, before rt.render for the same frames.
    // Returns false when this host is not (or no longer) the current owner: all sources are muted and panicked
    // in this callback, but the Handoff clock still advanced (global output time) unless retired.
    // Events for non-instrument tracks go to `hardware(e, offset)` (never both); `observe` feeds the Handoff
    // debug observer exactly like Handoff::process.
    template <typename Hardware> bool dispatch (int frames, bool observe, Hardware&& hardware) noexcept
    {
        if (! active.load (std::memory_order_acquire) || retired.load (std::memory_order_acquire)) return false;
        shared->dispatches.fetch_add (1, std::memory_order_relaxed);
        const auto exp = expected.load (std::memory_order_acquire);
        if (exp != bound && ! shared->silenced.load (std::memory_order_relaxed)) // authorized cancel: panic once, no latch
        {
            for (size_t i = 0; i < count; ++i) sources[i]->rebind (exp);
            bound = exp;
        }
        const auto start = int64_t (handoff->outputClock());
        shared->spanStart = start; shared->spanEnd = start + frames;
        // Always call: a refused/stale owner still advances the GLOBAL clock (silenced is a latch, generations never return).
        const bool current = handoff->processExpected (frames, exp, observe, [&] (const mmmidi::Event& e, int offset) noexcept {
                LiveSynthSource* target = nullptr;
                for (size_t i = 0; i < count; ++i) if (sources[i]->track == e.track) { target = sources[i].get(); break; }
                if (! target) { hardware (e, offset); return; }
                if (! PolySynthSource::supported (e)) { shared->unsupported.fetch_add (1, std::memory_order_relaxed); return; }
                if (target->push (start + offset, e)) shared->routed.fetch_add (1, std::memory_order_relaxed);
            });
        if (current && ! shared->silenced.load (std::memory_order_acquire)) return true;
        if (! current && ! shared->silenced.load (std::memory_order_relaxed)
            && (transitioning.load (std::memory_order_acquire) || expected.load (std::memory_order_acquire) != exp))
        {   // a funnel cancel is in flight or published: silence now, rebind on the next span, do not latch
            for (size_t i = 0; i < count; ++i) sources[i]->rebind (bound);
            return false;
        }
        if (! shared->silenced.load (std::memory_order_relaxed))
        {
            shared->silenced.store (true, std::memory_order_release);
            shared->refusals.fetch_add (1, std::memory_order_relaxed);
        }
        for (size_t i = 0; i < count; ++i) sources[i]->panic (SourceState::HostMuted);
        return false;
    }
    bool dispatch (int frames) noexcept
    {
        return dispatch (frames, false, [this] (const mmmidi::Event&, int) noexcept { shared->unknownTrack.fetch_add (1, std::memory_order_relaxed); });
    }
    const HostShared& stats() const noexcept { return *shared; }
};

// Publication guard for the one live SourceHost (DAW-D8c checkpoint 2a, still no Main/service caller).
// Audio thread: with() bumps an in-flight counter, reads the raw pointer, runs f, drops the counter (no
// allocation, locks or waits). Control thread: publish() once; unpublish() = clear pointer, retire (mute),
// wait until no callback is inside with(), then hand the owning shared_ptr back for control-side reclamation.
class HostSlot
{
    std::atomic<SourceHost*> ptr { nullptr };
    std::atomic<int> inFlight { 0 };
    std::shared_ptr<SourceHost> owner; // control thread only
public:
    bool publish (std::shared_ptr<SourceHost> host)
    {
        if (! host || owner) return false;
        owner = std::move (host);
        ptr.store (owner.get(), std::memory_order_seq_cst);
        return true;
    }
    template <typename F> bool with (F&& f) noexcept
    {
        inFlight.fetch_add (1, std::memory_order_seq_cst);
        auto* p = ptr.load (std::memory_order_seq_cst);
        if (p) f (*p);
        inFlight.fetch_sub (1, std::memory_order_seq_cst);
        return p != nullptr;
    }
    // Returns the host once no callback can still reference it; empty if none was published or the
    // wait timed out (the host then stays owned by the slot, muted, and unpublish may be retried).
    std::shared_ptr<SourceHost> unpublish (std::chrono::milliseconds timeout = std::chrono::milliseconds (2000))
    {
        if (! owner) return {};
        ptr.store (nullptr, std::memory_order_seq_cst);
        owner->retire();
        const auto deadline = std::chrono::steady_clock::now() + timeout;
        while (inFlight.load (std::memory_order_seq_cst) != 0)
        {
            if (std::chrono::steady_clock::now() > deadline) return {};
            std::this_thread::yield();
        }
        return std::move (owner);
    }
    // Control thread only: the owned host (null if none published). Valid until unpublish() returns it.
    SourceHost* controlHost() const noexcept { return owner.get(); }
    bool published() const noexcept { return ptr.load (std::memory_order_acquire) != nullptr; }
};
}
