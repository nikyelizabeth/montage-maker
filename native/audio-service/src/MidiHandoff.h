// Callback handoff plus bounded test observer; no production MIDI consumer is claimed.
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
public:
    bool pushBatch (const Event* events, size_t count) noexcept { return queue.pushBatch (events, count); }
    // Called only by the actual audio/null callback. The debug observer is fixed-size and lock-free.
    void process (int frames, bool observe) noexcept
    {
        const auto start = clock.load (std::memory_order_relaxed);
        queue.dispatch (int64_t (start), frames, [&] (const Event& e, int offset) noexcept {
            if (! observe) return;
            const auto w = observerWrite.load (std::memory_order_relaxed), r = observerRead.load (std::memory_order_acquire);
            if (uint32_t (w - r) == kCapacity) { observerOverflow.fetch_add (1, std::memory_order_relaxed); return; }
            observed[w & (kCapacity - 1)] = { e, offset };
            observerWrite.store (w + 1, std::memory_order_release);
        });
        clock.store (start + uint64_t (frames), std::memory_order_release);
    }
    // Control thread only; serialization/allocating JSON happens after this copy, outside the callback.
    bool popObserved (Observed& result) noexcept
    {
        const auto r = observerRead.load (std::memory_order_relaxed), w = observerWrite.load (std::memory_order_acquire);
        if (r == w) return false;
        result = observed[r & (kCapacity - 1)];
        observerRead.store (r + 1, std::memory_order_release);
        return true;
    }
    uint64_t outputClock() const noexcept { return clock.load (std::memory_order_acquire); }
    uint64_t refusedBatches() const noexcept { return queue.refusedBatches(); }
    uint64_t lateEvents() const noexcept { return queue.lateEvents(); }
    uint64_t consumedEvents() const noexcept { return queue.consumedEvents(); }
    uint64_t observerDropped() const noexcept { return observerOverflow.load (std::memory_order_relaxed); }
};
}
