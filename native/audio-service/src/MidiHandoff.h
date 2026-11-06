// Callback handoff to registered consumers plus a bounded test observer.
#pragma once
#include "MidiQueue.h"
namespace mmmidi
{
struct Observed { Event event; int offset = 0; };
class Handoff
{
    Queue queue;
    std::array<Observed, kCapacity> observed {};
    std::atomic<uint32_t> observerRead { 0 }, observerWrite { 0 };
    std::atomic<uint64_t> clock { 0 }, observerOverflow { 0 };
    std::atomic<uint64_t> appliedGeneration { 1 };
public:
    uint64_t cancel() noexcept { return queue.cancel(); }
    bool pushBatch (const Event* events, size_t count) noexcept { return queue.pushBatch (events, count); }
    // Called only by the actual audio/null callback. The debug observer is fixed-size and lock-free.
    template <typename Consumer> void process (int frames, bool observe, Consumer&& consumer) noexcept
    {
        const auto start = clock.load (std::memory_order_relaxed);
        appliedGeneration.store (queue.generation(), std::memory_order_release);
        queue.dispatch (int64_t (start), frames, [&] (const Event& e, int offset) noexcept {
            consumer (e, offset);
            if (! observe) return;
            const auto w = observerWrite.load (std::memory_order_relaxed), r = observerRead.load (std::memory_order_acquire);
            if (uint32_t (w - r) == kCapacity) { observerOverflow.fetch_add (1, std::memory_order_relaxed); return; }
            observed[w & (kCapacity - 1)] = { e, offset };
            observerWrite.store (w + 1, std::memory_order_release);
        });
        clock.store (start + uint64_t (frames), std::memory_order_release);
    }
    void process (int frames, bool observe) noexcept { process (frames, observe, [] (const Event&, int) noexcept {}); }
    // Optional explicit owner for future instrument routing. Existing process() is
    // unchanged. Valid device frames advance GLOBAL output time even on refusal;
    // false never acknowledges a replacement owner and requires host mute/discard.
    template <typename Consumer> bool processExpected (int frames, uint64_t expected, bool observe, Consumer&& consumer) noexcept
    {
        const auto start = clock.load (std::memory_order_relaxed);
        if (expected == 0 || frames <= 0 || frames > 4096 || start > uint64_t (kMaxSample - frames)) return false;
        const bool current = queue.dispatchExpected (expected, int64_t (start), frames, [&] (const Event& e, int offset) noexcept {
            consumer (e, offset);
            if (! observe) return;
            const auto w = observerWrite.load (std::memory_order_relaxed), r = observerRead.load (std::memory_order_acquire);
            if (uint32_t (w - r) == kCapacity) { observerOverflow.fetch_add (1, std::memory_order_relaxed); return; }
            observed[w & (kCapacity - 1)] = { e, offset };
            observerWrite.store (w + 1, std::memory_order_release);
        });
        if (current) appliedGeneration.store (expected, std::memory_order_release);
        clock.store (start + uint64_t (frames), std::memory_order_release);
        return current;
    }
    // Control thread only; serialization/allocating JSON happens after this copy, outside the callback.
    bool popObserved (Observed& result) noexcept
    {
        const auto r = observerRead.load (std::memory_order_relaxed), w = observerWrite.load (std::memory_order_acquire);
        auto next = r;
        while (next != w)
        {
            result = observed[next & (kCapacity - 1)]; ++next;
            observerRead.store (next, std::memory_order_release);
            if (result.event.generation == queue.generation()) return true;
        }
        return false;
    }
    uint64_t outputClock() const noexcept { return clock.load (std::memory_order_acquire); }
    uint64_t refusedBatches() const noexcept { return queue.refusedBatches(); }
    uint64_t lateEvents() const noexcept { return queue.lateEvents(); }
    uint64_t consumedEvents() const noexcept { return queue.consumedEvents(); }
    uint64_t observerDropped() const noexcept { return observerOverflow.load (std::memory_order_relaxed); }
    uint64_t generation() const noexcept { return queue.generation(); }
    uint64_t acknowledgedGeneration() const noexcept { return appliedGeneration.load (std::memory_order_acquire); }
    uint64_t cancelledEvents() const noexcept { return queue.cancelledEvents(); }
};
}
