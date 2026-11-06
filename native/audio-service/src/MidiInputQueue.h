// Fixed bounded MPSC input handoff. MIDI backend callbacks need not be serialized.
#pragma once
#include <array>
#include <atomic>
#include <cstdint>
#include <type_traits>
namespace mmmidi
{
template <typename T, uint32_t Capacity> class InputQueue
{
    static_assert (Capacity > 1 && (Capacity & (Capacity - 1)) == 0);
    static_assert (std::is_trivially_copyable<T>::value);
    static_assert (std::atomic<uint64_t>::is_always_lock_free);
    struct Slot { std::atomic<uint64_t> sequence { 0 }; T value {}; };
    std::array<Slot, Capacity> slots;
    alignas (64) std::atomic<uint64_t> enqueue { 0 };
    alignas (64) uint64_t dequeue = 0; // single consumer only
public:
    InputQueue() noexcept { for (uint32_t i = 0; i < Capacity; ++i) slots[i].sequence.store (i, std::memory_order_relaxed); }
    bool push (const T& value) noexcept
    {
        auto pos = enqueue.load (std::memory_order_relaxed);
        // A callback never spins indefinitely under contention. Failure is an interruption, not silent loss.
        for (int attempt = 0; attempt < 8; ++attempt)
        {
            auto& slot = slots[pos & (Capacity - 1)];
            const auto sequence = slot.sequence.load (std::memory_order_acquire);
            const auto difference = int64_t (sequence - pos);
            if (difference < 0) return false;
            if (difference > 0) { pos = enqueue.load (std::memory_order_relaxed); continue; }
            if (! enqueue.compare_exchange_weak (pos, pos + 1, std::memory_order_relaxed)) continue;
            slot.value = value;
            slot.sequence.store (pos + 1, std::memory_order_release);
            return true;
        }
        return false;
    }
    bool pop (T& value) noexcept
    {
        auto& slot = slots[dequeue & (Capacity - 1)];
        if (slot.sequence.load (std::memory_order_acquire) != dequeue + 1) return false;
        value = slot.value;
        slot.sequence.store (dequeue + Capacity, std::memory_order_release);
        ++dequeue;
        return true;
    }
    bool empty() const noexcept { return slots[dequeue & (Capacity - 1)].sequence.load (std::memory_order_acquire) != dequeue + 1; }
};
struct InputPacket
{
    std::array<uint8_t, 3> data {};
    uint8_t size = 0;
    double deviceTimeSeconds = 0;
    double receivedDeviceTimeSeconds = 0;
    int64_t receivedHostNs = 0;
};
}
