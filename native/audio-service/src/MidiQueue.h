// DAW-D1: bounded SPSC handoff. One serialized control producer, one audio consumer.
// Scheduling uses monotonic output samples, not the looping/seeking musical playhead.
// No allocation, locks, I/O, retries or waits in pushBatch/dispatch. No devices or synth are enabled here.
#pragma once
#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>

namespace mmmidi
{
constexpr uint32_t kCapacity = 1024;
constexpr int64_t kMaxSample = int64_t { 1 } << 40;
enum class Kind : uint8_t { NoteOff, NoteOn, Control, PitchBend, ChannelPressure, PolyPressure, Program, AllNotesOff };
struct Event
{
    int64_t sample = 0;
    uint32_t track = 0, id = 0;
    Kind kind = Kind::NoteOff;
    uint8_t channel = 0, number = 0;
    uint16_t value = 0;
    uint64_t generation = 0; // assigned by the serialized producer, never supplied over IPC
};
inline bool valid (const Event& e) noexcept
{
    if (e.sample < 0 || e.sample > kMaxSample || e.track == 0 || e.channel > 15 || e.number > 127) return false;
    switch (e.kind)
    {
        case Kind::PitchBend: return e.value <= 16383;
        case Kind::NoteOff: case Kind::NoteOn: case Kind::Control: case Kind::ChannelPressure:
        case Kind::PolyPressure: case Kind::Program: case Kind::AllNotesOff: return e.value <= 127;
        default: return false;
    }
}
class Queue
{
    static_assert (std::atomic<uint32_t>::is_always_lock_free, "MIDI queue indices must be lock-free");
    static_assert (std::atomic<uint64_t>::is_always_lock_free, "MIDI counters must be lock-free");
    std::array<Event, kCapacity> events {};
    alignas (64) std::atomic<uint32_t> read { 0 };
    alignas (64) std::atomic<uint32_t> write { 0 };
    std::atomic<uint64_t> refused { 0 }, late { 0 }, consumed { 0 }, cancelled { 0 }, activeGeneration { 1 };
    int64_t lastSample = -1; // producer only; clock remains monotonic for this queue's lifetime
    // A fixed published prefix is owned until the final release-store. Cancellation
    // may invalidate that prefix, but never authorizes consuming a newer owner's data.
    template <typename Consumer, typename Hook> bool dispatchExpectedImpl (uint64_t expected, int64_t blockStart, int frames, Consumer&& callback, Hook&& afterCheck) noexcept
    {
        if (expected == 0 || blockStart < 0 || blockStart > kMaxSample || frames <= 0 || frames > 4096 || blockStart > kMaxSample - frames || generation() != expected) return false;
        afterCheck(); // production instantiation is an inline no-op; deterministic barrier only in the test API
        auto r = read.load (std::memory_order_relaxed);
        const auto w = write.load (std::memory_order_acquire);
        uint64_t n = 0, delayed = 0, removed = 0;
        bool current = true;
        while (r != w)
        {
            if (generation() != expected) { current = false; break; }
            const auto& e = events[r & (kCapacity - 1)];
            if (e.generation > expected) { current = false; break; } // leave replacement and everything after it untouched
            if (e.generation < expected) { ++r; ++removed; continue; }
            if (e.sample >= blockStart + frames) break;
            const int offset = e.sample < blockStart ? 0 : int (e.sample - blockStart);
            if (e.sample < blockStart) ++delayed;
            callback (e, offset);
            ++r; ++n;
            if (generation() != expected) { current = false; break; }
        }
        read.store (r, std::memory_order_release); // only the inspected old prefix, never a newer generation
        consumed.fetch_add (n, std::memory_order_relaxed);
        late.fetch_add (delayed, std::memory_order_relaxed);
        cancelled.fetch_add (removed, std::memory_order_relaxed);
        return current && generation() == expected;
    }
public:
    // Whole-batch publication: a refusal leaves all previously queued events intact.
    bool pushBatch (const Event* input, size_t count) noexcept
    {
        if (input == nullptr || count == 0 || count > kCapacity) { refused.fetch_add (1, std::memory_order_relaxed); return false; }
        const auto w = write.load (std::memory_order_relaxed), r = read.load (std::memory_order_acquire);
        if (count > kCapacity - uint32_t (w - r)) { refused.fetch_add (1, std::memory_order_relaxed); return false; }
        auto previous = lastSample;
        for (size_t i = 0; i < count; ++i)
        {
            if (! valid (input[i]) || input[i].sample < previous) { refused.fetch_add (1, std::memory_order_relaxed); return false; }
            previous = input[i].sample;
        }
        const auto generation = activeGeneration.load (std::memory_order_relaxed);
        for (size_t i = 0; i < count; ++i)
        {
            auto event = input[i]; event.generation = generation;
            events[(w + uint32_t (i)) & (kCapacity - 1)] = event;
        }
        lastSample = previous;
        write.store (w + uint32_t (count), std::memory_order_release);
        return true;
    }
    // Control producer only. Never rewrites consumer indices or waits for a future scheduled event.
    uint64_t cancel() noexcept
    {
        lastSample = -1;
        return activeGeneration.fetch_add (1, std::memory_order_acq_rel) + 1;
    }
    uint64_t generation() const noexcept { return activeGeneration.load (std::memory_order_acquire); }
    // Audio thread: only the finite published prefix, at most kCapacity events, is inspected.
    // The callback must be noexcept and RT-safe. It receives the exact offset within this output block.
    template <typename Consumer> void dispatch (int64_t blockStart, int frames, Consumer&& callback) noexcept
    {
        if (blockStart < 0 || blockStart > kMaxSample || frames <= 0 || frames > 4096 || blockStart > kMaxSample - frames) return;
        auto r = read.load (std::memory_order_relaxed);
        const auto w = write.load (std::memory_order_acquire);
        uint64_t n = 0, delayed = 0;
        while (r != w)
        {
            const auto& e = events[r & (kCapacity - 1)];
            if (e.generation != generation()) { ++r; cancelled.fetch_add (1, std::memory_order_relaxed); continue; }
            if (e.sample >= blockStart + frames) break;
            const int offset = e.sample < blockStart ? 0 : int (e.sample - blockStart);
            if (e.sample < blockStart) ++delayed;
            callback (e, offset);
            ++r; ++n;
        }
        read.store (r, std::memory_order_release);
        consumed.fetch_add (n, std::memory_order_relaxed);
        late.fetch_add (delayed, std::memory_order_relaxed);
    }
    // False means ownership changed/refused: the host must discard/mute its output.
    // Consumption isolation only, not a security-revocation or synth-panic barrier.
    template <typename Consumer> bool dispatchExpected (uint64_t expected, int64_t blockStart, int frames, Consumer&& callback) noexcept
    {
        return dispatchExpectedImpl (expected, blockStart, frames, callback, []() noexcept {});
    }
#if defined (MM_MIDI_TEST_HOOKS)
    template <typename Consumer, typename Hook> bool dispatchExpectedForTest (uint64_t expected, int64_t blockStart, int frames, Consumer&& callback, Hook&& afterCheck) noexcept
    {
        return dispatchExpectedImpl (expected, blockStart, frames, callback, afterCheck);
    }
#endif
    uint64_t refusedBatches() const noexcept { return refused.load (std::memory_order_relaxed); }
    uint64_t lateEvents() const noexcept { return late.load (std::memory_order_relaxed); }
    uint64_t consumedEvents() const noexcept { return consumed.load (std::memory_order_relaxed); }
    uint64_t cancelledEvents() const noexcept { return cancelled.load (std::memory_order_relaxed); }
};
}
