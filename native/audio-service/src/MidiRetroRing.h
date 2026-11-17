// Retrospective MIDI history (R12b-retrospective-midi-record): a fixed-size, overwrite-oldest RAM ring per MIDI input.
// Producer: the MIDI backend callback (any thread, callbacks need not be serialized) and test injection. It is wait-free:
// one fetch_add, one compare-exchange attempt, plain atomic stores; no locks, waiting, allocation, I/O or retry loops.
// Consumer: the control thread only (snapshot reads by sequence number). A slot is published with a per-slot sequence
// (seqlock): odd while written, 2*pos+2 when packet `pos` is complete, so a reader never returns a torn or overwritten packet.
// RAM only: nothing here is ever written to disk; main clears it on lock, project close and locate (docs/help/music/retrospective-midi-record.md).
#pragma once
#include <array>
#include <atomic>
#include <cstdint>
#include <cstring>
namespace mmmidi
{
/** One short channel-voice message plus the same timestamps the capture lease reports (src/shared/midiClock.ts). */
struct RetroPacket
{
    uint64_t seq = 0; // monotonic packet number since the service started (never reused; readers resume with `since`)
    std::array<uint8_t, 3> data {};
    uint8_t size = 0;
    double deviceTimeSeconds = 0;
    double receivedDeviceTimeSeconds = 0;
    int64_t receivedHostNs = 0;
};

template <uint32_t Capacity> class RetroRing
{
    static_assert (Capacity > 1 && (Capacity & (Capacity - 1)) == 0);
    static_assert (std::atomic<uint64_t>::is_always_lock_free);
    // Payload is stored as atomic words so a concurrent overwrite is a defined (detected) race, not undefined behaviour.
    struct Slot { std::atomic<uint64_t> sequence { 0 }; std::atomic<uint64_t> bytes { 0 }, device { 0 }, received { 0 }, host { 0 }; };
    std::array<Slot, Capacity> slots;
    alignas (64) std::atomic<uint64_t> next { 0 };   // next packet number to claim
    alignas (64) std::atomic<uint64_t> floor { 0 };  // packets below this were cleared (control thread writes)
    std::atomic<bool> enabled { false };
    std::atomic<uint64_t> collisions { 0 };          // a writer lapped by another writer on the same slot (needs Capacity concurrent callbacks)
    static uint64_t bits (double v) noexcept { uint64_t u; std::memcpy (&u, &v, sizeof u); return u; }
    static double real (uint64_t u) noexcept { double v; std::memcpy (&v, &u, sizeof v); return v; }
    friend struct RetroRingTestAccess; // midi_test.cpp only: sets a slot's sequence to model a writer mid-copy
public:
    static constexpr uint32_t capacity = Capacity;
    bool isEnabled() const noexcept { return enabled.load (std::memory_order_acquire); }
    /** Control thread. Turning on or off always starts an empty history (off releases nothing: the storage is fixed). */
    void setEnabled (bool on) noexcept { clear(); enabled.store (on, std::memory_order_release); }
    /** Control thread: forget everything recorded so far (locate, loop wrap, lock, project close). */
    void clear() noexcept { floor.store (next.load (std::memory_order_acquire), std::memory_order_release); }
    uint64_t nextSeq() const noexcept { return next.load (std::memory_order_acquire); }
    uint64_t collisionCount() const noexcept { return collisions.load (std::memory_order_relaxed); }
    /** Oldest packet number a read can still return (cleared or overwritten ones are gone). */
    uint64_t oldestSeq() const noexcept
    {
        const auto end = next.load (std::memory_order_acquire), lap = end > Capacity ? end - Capacity : 0;
        const auto f = floor.load (std::memory_order_acquire);
        return f > lap ? f : lap;
    }

    /** Producer (MIDI callback). Wait-free; returns false when history is off or the slot was lapped (counted). */
    bool push (const uint8_t* b, int n, double deviceTime, double receivedTime, int64_t hostNs) noexcept
    {
        if (! enabled.load (std::memory_order_acquire) || n < 1 || n > 3) return false;
        const uint64_t pos = next.fetch_add (1, std::memory_order_acq_rel);
        auto& slot = slots[pos & (Capacity - 1)];
        // Take the slot only from an older, completed packet (even and below ours). An odd value (another writer mid-copy)
        // or a newer packet means we were lapped while preempted: drop ours, so the newest data always wins and a slot
        // never gets stuck. One attempt only: the callback never spins.
        uint64_t seen = slot.sequence.load (std::memory_order_acquire);
        if ((seen & 1) != 0 || seen > 2 * pos || ! slot.sequence.compare_exchange_strong (seen, 2 * pos + 1, std::memory_order_acquire, std::memory_order_relaxed))
        {
            collisions.fetch_add (1, std::memory_order_relaxed);
            return false; // reader sees the slot's sequence != 2*pos+2 and skips packet `pos`
        }
        std::atomic_thread_fence (std::memory_order_release);
        uint64_t packed = (uint64_t) n;
        for (int i = 0; i < n; ++i) packed |= (uint64_t) b[i] << (8 * (i + 1));
        slot.bytes.store (packed, std::memory_order_relaxed);
        slot.device.store (bits (deviceTime), std::memory_order_relaxed);
        slot.received.store (bits (receivedTime), std::memory_order_relaxed);
        slot.host.store ((uint64_t) hostNs, std::memory_order_relaxed);
        slot.sequence.store (2 * pos + 2, std::memory_order_release);
        return true;
    }

    /** Control thread. Copies up to `max` complete packets with seq >= since (oldest first) into `out`. `resume` gets the
     * packet number to pass as the next `since`; `skipped` counts packets in range that were in flight or overwritten. */
    int read (uint64_t since, RetroPacket* out, int max, uint64_t& resume, uint64_t& skipped) const noexcept
    {
        const auto end = next.load (std::memory_order_acquire);
        auto pos = oldestSeq();
        if (since > pos) pos = since;
        int count = 0;
        skipped = 0;
        for (; pos < end && count < max; ++pos)
        {
            const auto& slot = slots[pos & (Capacity - 1)];
            const auto s1 = slot.sequence.load (std::memory_order_acquire);
            // Claimed by packet `pos`'s writer but not published yet: stop here (resume = pos) so the next read returns it;
            // skipping would move `resume` past a packet that is about to exist (a lost note-off in a captured phrase).
            if (s1 == 2 * pos + 1) break;
            if (s1 != 2 * pos + 2) { ++skipped; continue; }
            const auto packed = slot.bytes.load (std::memory_order_relaxed);
            RetroPacket p;
            p.seq = pos;
            p.size = (uint8_t) (packed & 0xff);
            for (int i = 0; i < 3; ++i) p.data[(size_t) i] = (uint8_t) (packed >> (8 * (i + 1)));
            p.deviceTimeSeconds = real (slot.device.load (std::memory_order_relaxed));
            p.receivedDeviceTimeSeconds = real (slot.received.load (std::memory_order_relaxed));
            p.receivedHostNs = (int64_t) slot.host.load (std::memory_order_relaxed);
            std::atomic_thread_fence (std::memory_order_acquire);
            if (slot.sequence.load (std::memory_order_relaxed) != s1 || p.size < 1 || p.size > 3) { ++skipped; continue; }
            out[count++] = p;
        }
        resume = pos;
        return count;
    }
};
}
