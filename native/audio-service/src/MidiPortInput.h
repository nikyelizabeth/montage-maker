// JUCE port ownership lives on control thread; callbacks only copy fixed short messages into bounded MPSC storage.
#pragma once
#include <juce_audio_devices/juce_audio_devices.h>
#include "MidiInputQueue.h"
#include "MidiInputLease.h"
#include "MidiSyncInput.h"
#include "MidiRetroRing.h"
#include <chrono>
#include <memory>
#include <thread>
#include <cmath>
namespace mmmidi
{
class PortInput : public juce::MidiInputCallback
{
    InputQueue<InputPacket, 1024> packets;
    InputLease<InputPacket> lease; // Control thread only; retains a read until durable journal acknowledgement.
    std::unique_ptr<juce::MidiInput> port;
    std::atomic<bool> interrupted { false };
    std::atomic<bool> capture { false };
    std::atomic<uint32_t> callbacks { 0 };
    std::atomic<uint64_t> accepted { 0 }, unsupported { 0 }, refused { 0 };
    std::atomic<uint64_t> timing { 0 };
    std::atomic<uint32_t> held[4] {}; // held-note bitmap (pitch 0-127) for UI key lighting; relaxed atomics, no locks
    void trackHeld (const uint8_t* b, int n) noexcept
    {
        const int kind = b[0] & 0xf0;
        if (n == 3 && (kind == 0x90 || kind == 0x80))
        {
            const bool on = kind == 0x90 && b[2] != 0;
            const uint32_t bit = 1u << (b[1] & 31);
            if (on) held[b[1] >> 5].fetch_or (bit, std::memory_order_relaxed);
            else held[b[1] >> 5].fetch_and (~bit, std::memory_order_relaxed);
        }
        else if (n == 3 && kind == 0xb0 && (b[1] == 123 || b[1] == 120))
            for (auto& w : held) w.store (0, std::memory_order_relaxed);
    }
    SyncInput sync; // ST6a: MIDI clock / MTC bytes for the sync follower; off until midiSyncSet
    RetroRing<8192> retro; // retrospective MIDI history (RAM only); off until midiRetroSet; must match RETRO_RING_PACKETS
public:
    SyncInput& syncInput() noexcept { return sync; }
    RetroRing<8192>& retroRing() noexcept { return retro; }
    const RetroRing<8192>& retroRing() const noexcept { return retro; }
    bool isHeld (int pitch) const noexcept { return pitch >= 0 && pitch < 128 && (held[pitch >> 5].load (std::memory_order_relaxed) >> (pitch & 31) & 1u) != 0; }
private:
    bool virtualPort = false;
    int64_t (*hostClock)() noexcept;
public:
    juce::String id, name;
    explicit PortInput (juce::String identifier, juce::String label, int64_t (*clock)() noexcept) : hostClock (clock), id (std::move (identifier)), name (std::move (label)) {}
    ~PortInput() override { close(); }
    bool open (bool virtualTest = false)
    {
        if (isOpen()) return true;
        if (interrupted.load()) return false; // drain/reset explicitly, never silently reconnect a failed stream
        virtualPort = virtualTest;
        if (virtualTest) return true;
        port = juce::MidiInput::openDevice (id, this);
        if (! port) return false;
        port->start();
        return true;
    }
    void close()
    {
        capture.store (false);
        if (port) { port->stop(); port.reset(); }
        retro.clear(); // a closed or lost port forgets its history (a phrase never straddles a reconnect)
        virtualPort = false;
    }
    bool isOpen() const noexcept { return virtualPort || port != nullptr; } // control thread only
    bool hasPending() const noexcept { return lease.pending() || ! packets.empty(); } // single consumer/control thread only
    bool isInterrupted() const noexcept { return interrupted.load (std::memory_order_acquire); }
    bool isCapturing() const noexcept { return capture.load (std::memory_order_acquire); }
    bool setCapture (bool on)
    {
        if (on && (! isOpen() || isInterrupted() || hasPending())) return false;
        capture.store (on); // paired with callback activity, so stop can prove every accepted packet was published
        if (! on)
        {
            const auto end = std::chrono::steady_clock::now() + std::chrono::milliseconds (100);
            while (callbacks.load() != 0)
            {
                if (std::chrono::steady_clock::now() >= end) return false;
                std::this_thread::sleep_for (std::chrono::milliseconds (1)); // control thread only
            }
        }
        return true;
    }
    void disconnect() { interrupted.store (true, std::memory_order_release); capture.store (false, std::memory_order_release); close(); }
    bool resetAfterDrain() { if (isOpen() || hasPending()) return false; interrupted.store (false, std::memory_order_release); return true; }
    uint64_t acceptedCount() const noexcept { return accepted.load (std::memory_order_relaxed); }
    uint64_t unsupportedCount() const noexcept { return unsupported.load (std::memory_order_relaxed); }
    uint64_t refusedCount() const noexcept { return refused.load (std::memory_order_relaxed); }
    uint64_t timingCount() const noexcept { return timing.load (std::memory_order_relaxed); }
    bool hasLease() const noexcept { return lease.pending(); }
    bool readLease() noexcept { return lease.read ([this] (InputPacket& result) noexcept { return packets.pop (result); }); }
    const InputLease<InputPacket>& leased() const noexcept { return lease; }
    bool ackLease (uint64_t token) noexcept { return lease.ack (token); }
    bool pop (InputPacket& result) noexcept { return ! lease.pending() && packets.pop (result); }
    void handleIncomingMidiMessage (juce::MidiInput*, const juce::MidiMessage& message) override
    {
        struct Active { std::atomic<uint32_t>& n; explicit Active (std::atomic<uint32_t>& v) noexcept : n (v) { n.fetch_add (1); } ~Active() { n.fetch_sub (1); } } active (callbacks);
        if (interrupted.load (std::memory_order_acquire)) return;
        const int n = message.getRawDataSize();
        const auto* bytes = message.getRawData();
        // Active sensing and timing-clock heartbeats are not musical events. Clock/MTC bytes go to the sync queue (ST6a)
        // when the follower is on; they never start, extend or interrupt a take.
        if (n == 1 && bytes[0] == 0xfe) { timing.fetch_add (1, std::memory_order_relaxed); return; }
        if (isSyncMessage (bytes, n)) { sync.offer (bytes, n, sync.isEnabled() ? hostClock() : 0); timing.fetch_add (1, std::memory_order_relaxed); return; }
        // Only MIDI1 channel-voice short messages; system/SysEx/UMP need a separate bounded contract.
        bool valid = n >= 2 && n <= 3 && bytes[0] >= 0x80 && bytes[0] < 0xf0 && std::isfinite (message.getTimeStamp());
        if (valid) valid = n == (((bytes[0] & 0xe0) == 0xc0) ? 2 : 3);
        for (int i = 1; valid && i < n; ++i) valid = bytes[i] <= 127;
        if (! valid) { unsupported.fetch_add (1, std::memory_order_relaxed); if (capture.load()) interrupted.store (true, std::memory_order_release); return; }
        trackHeld (bytes, n);
        const bool capturing = capture.load();
        if (! capturing && ! retro.isEnabled()) { accepted.fetch_add (1, std::memory_order_relaxed); return; } // activity only, never starts a take
        InputPacket packet;
        packet.size = (uint8_t) n;
        for (int i = 0; i < n; ++i) packet.data[(size_t) i] = bytes[i];
        packet.deviceTimeSeconds = message.getTimeStamp();
        packet.receivedDeviceTimeSeconds = juce::Time::getMillisecondCounterHiRes() / 1000.0;
        packet.receivedHostNs = hostClock();
        // Retrospective history is independent of a take: it never starts, ends or interrupts one, and a full or
        // lapped history slot only drops the oldest memory (never counted as a refused capture packet).
        retro.push (bytes, n, packet.deviceTimeSeconds, packet.receivedDeviceTimeSeconds, packet.receivedHostNs);
        if (! capturing) { accepted.fetch_add (1, std::memory_order_relaxed); return; }
        if (! packets.push (packet)) { refused.fetch_add (1, std::memory_order_relaxed); interrupted.store (true, std::memory_order_release); }
        else accepted.fetch_add (1, std::memory_order_relaxed);
    }
};
}
