// ST6a: MIDI clock / MTC input bytes for the sync follower (src/shared/music/midiSync.ts).
// JUCE-free and allocation-free: the port callback only classifies a short message and pushes a fixed 16-byte packet
// into the bounded MPSC queue (MidiInputQueue.h); the control thread drains it. Never waits, never allocates.
#pragma once
#include "MidiInputQueue.h"
#include <array>
#include <cstdint>
namespace mmmidi
{
struct SyncPacket
{
    std::array<uint8_t, 10> data {};
    uint8_t size = 0;
    int64_t receivedHostNs = 0;
};

// True for exactly the messages the sync core understands: F8/FA/FB/FC, F1 quarter frame, F2 song position and the MTC
// full-frame SysEx (F0 7F <dev> 01 01 hh mm ss ff F7). Everything else keeps the existing supported/unsupported rules.
inline bool isSyncMessage (const uint8_t* b, int n) noexcept
{
    if (b == nullptr) return false;
    if (n == 1) return b[0] == 0xf8 || b[0] == 0xfa || b[0] == 0xfb || b[0] == 0xfc;
    if (n == 2) return b[0] == 0xf1 && b[1] <= 0x7f;
    if (n == 3) return b[0] == 0xf2 && b[1] <= 0x7f && b[2] <= 0x7f;
    if (n == 10)
    {
        if (b[0] != 0xf0 || b[1] != 0x7f || b[2] > 0x7f || b[3] != 0x01 || b[4] != 0x01 || b[9] != 0xf7) return false;
        for (int i = 5; i <= 8; ++i) if (b[i] > 0x7f) return false;
        return true;
    }
    return false;
}

class SyncInput
{
    InputQueue<SyncPacket, 512> packets;
    std::atomic<bool> enabled { false };
    std::atomic<uint64_t> accepted { 0 }, dropped { 0 };
public:
    void setEnabled (bool on) noexcept { enabled.store (on, std::memory_order_release); }
    bool isEnabled() const noexcept { return enabled.load (std::memory_order_acquire); }
    // Callback thread. Safe for any message; returns true when it was a sync message (queued or not).
    bool offer (const uint8_t* bytes, int n, int64_t hostNs) noexcept
    {
        if (! isSyncMessage (bytes, n)) return false;
        if (! enabled.load (std::memory_order_acquire)) return true;
        SyncPacket p; p.size = (uint8_t) n; p.receivedHostNs = hostNs;
        for (int i = 0; i < n; ++i) p.data[(size_t) i] = bytes[i];
        if (packets.push (p)) accepted.fetch_add (1, std::memory_order_relaxed);
        else dropped.fetch_add (1, std::memory_order_relaxed);
        return true;
    }
    bool pop (SyncPacket& out) noexcept { return packets.pop (out); } // single consumer (control thread)
    uint64_t acceptedCount() const noexcept { return accepted.load (std::memory_order_relaxed); }
    uint64_t droppedCount() const noexcept { return dropped.load (std::memory_order_relaxed); }
};
}
