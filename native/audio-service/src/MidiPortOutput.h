// Hardware sends are owned by a worker, never the audio callback. Configuration is control-thread only.
#pragma once
#include <juce_audio_devices/juce_audio_devices.h>
#include "MidiHandoff.h"
#include "MidiInputQueue.h"
#include <chrono>
#include <thread>
#include <memory>
namespace mmmidi
{
struct OutputPacket { Event event; int64_t dueNs = 0; };
struct SentPacket { uint32_t eventId = 0; uint64_t generation = 0; int64_t dueNs = 0, sentNs = 0; std::array<uint8_t, 3> bytes {}; uint8_t size = 0; bool panic = false; };
class PortOutput
{
    Handoff& source;
    int64_t (*hostClock)() noexcept;
    std::unique_ptr<juce::MidiOutput> port;
    InputQueue<OutputPacket, 1024> packets;
    InputQueue<SentPacket, 1024> sent;
    std::thread worker;
    bool virtualPort = false;
    std::atomic<bool> stopRequested { false }, failed { false };
    std::atomic<bool> activated { false };
    std::atomic<bool> testHold { false }, held { false };
    bool opened = false;
    std::atomic<uint64_t> refused { 0 }, delivered { 0 }, observerDropped { 0 }, panicAck { 0 };
    std::atomic<int64_t> maxLatenessNs { 0 };
    bool send (const uint8_t* bytes, int size, uint32_t eventId, uint64_t generation, int64_t dueNs, bool panic)
    {
        const int64_t now = hostClock();
        bool ok = true;
        if (port) { const juce::MidiMessage message (bytes, size); ok = port->sendMessageNow (message); }
        if (! ok) failed.store (true, std::memory_order_release);
        if (virtualPort)
        {
            SentPacket packet; packet.eventId = eventId; packet.generation = generation; packet.dueNs = dueNs; packet.sentNs = now; packet.size = (uint8_t) size; packet.panic = panic;
            for (int i = 0; i < size; ++i) packet.bytes[(size_t) i] = bytes[i];
            if (! sent.push (packet)) observerDropped.fetch_add (1, std::memory_order_relaxed);
        }
        if (! panic)
        {
            delivered.fetch_add (ok ? 1 : 0, std::memory_order_relaxed);
            auto old = maxLatenessNs.load (std::memory_order_relaxed);
            const auto late = std::max (int64_t { 0 }, now - dueNs);
            if (late > old) maxLatenessNs.store (late, std::memory_order_relaxed); // worker is the only writer
        }
        return ok;
    }
    bool silence (uint64_t generation)
    {
        bool ok = true;
        for (int channel = 0; channel < 16; ++channel)
            for (const int controller : { 64, 123, 120 }) // sustain release, all notes off, all sound off
            {
                const uint8_t bytes[] = { uint8_t (0xb0 | channel), uint8_t (controller), 0 };
                if (! send (bytes, 3, 0, generation, hostClock(), true)) ok = false;
            }
        if (ok) panicAck.store (generation, std::memory_order_release);
        return ok;
    }
    void run()
    {
        uint64_t seen = 0;
        bool havePending = false;
        OutputPacket pending;
        for (;;)
        {
            if (! activated.load (std::memory_order_acquire))
            {
                if (stopRequested.load (std::memory_order_acquire)) break;
                std::this_thread::sleep_for (std::chrono::milliseconds (1)); continue;
            }
            const auto generation = source.generation();
            if (generation != seen) { silence (generation); seen = generation; }
            if (stopRequested.load (std::memory_order_acquire) || failed.load (std::memory_order_acquire)) { silence (generation); break; }
            if (havePending && pending.event.generation != generation) havePending = false;
            if (! havePending) havePending = packets.pop (pending);
            if (! havePending || pending.event.generation != generation) { havePending = false; held.store (false, std::memory_order_release); std::this_thread::sleep_for (std::chrono::milliseconds (1)); continue; }
            held.store (testHold.load (std::memory_order_acquire), std::memory_order_release);
            if (held.load (std::memory_order_relaxed)) { std::this_thread::sleep_for (std::chrono::milliseconds (1)); continue; }
            if (hostClock() < pending.dueNs) { std::this_thread::sleep_for (std::chrono::milliseconds (1)); continue; }
            const auto& e = pending.event;
            const int channel = e.channel;
            uint8_t bytes[] = { 0, e.number, uint8_t (e.value) };
            int size = 3;
            switch (e.kind)
            {
                case Kind::NoteOff: bytes[0] = uint8_t (0x80 | channel); break;
                case Kind::NoteOn: bytes[0] = uint8_t (0x90 | channel); break;
                case Kind::Control: bytes[0] = uint8_t (0xb0 | channel); break;
                case Kind::PolyPressure: bytes[0] = uint8_t (0xa0 | channel); break;
                case Kind::PitchBend: bytes[0] = uint8_t (0xe0 | channel); bytes[1] = uint8_t (e.value & 127); bytes[2] = uint8_t ((e.value >> 7) & 127); break;
                case Kind::Program: bytes[0] = uint8_t (0xc0 | channel); bytes[1] = uint8_t (e.value); size = 2; break;
                case Kind::ChannelPressure: bytes[0] = uint8_t (0xd0 | channel); bytes[1] = uint8_t (e.value); size = 2; break;
                case Kind::AllNotesOff: bytes[0] = uint8_t (0xb0 | channel); bytes[1] = 123; bytes[2] = 0; break;
            }
            // Generation may change while waiting. Do not send an old pending event after observing cancellation.
            if (e.generation == source.generation()) send (bytes, size, e.id, e.generation, pending.dueNs, false);
            havePending = false;
            held.store (false, std::memory_order_release);
        }
    }
public:
    juce::String id, name;
    uint32_t handle = 0;
    PortOutput (Handoff& handoff, int64_t (*clock)() noexcept, juce::String identifier, juce::String label)
        : source (handoff), hostClock (clock), id (std::move (identifier)), name (std::move (label)) {}
    ~PortOutput() { close(); }
    bool open (bool virtualTest)
    {
        virtualPort = virtualTest;
        if (! virtualTest) { port = juce::MidiOutput::openDevice (id); if (! port) return false; }
        opened = true;
        return true;
    }
    bool start()
    {
        try { worker = std::thread ([this] { run(); }); return true; }
        catch (...) { failed.store (true, std::memory_order_release); return false; }
    }
    void activate() noexcept { activated.store (true, std::memory_order_release); }
    void close()
    {
        stopRequested.store (true, std::memory_order_release);
        if (worker.joinable()) worker.join(); // control thread; callback has already been detached from the registry
        port.reset();
        opened = false;
    }
    bool enqueue (const Event& event, int64_t dueNs) noexcept
    {
        if (failed.load (std::memory_order_acquire) || stopRequested.load (std::memory_order_acquire)) { refused.fetch_add (1, std::memory_order_relaxed); return false; }
        if (! packets.push ({ event, dueNs })) { refused.fetch_add (1, std::memory_order_relaxed); failed.store (true, std::memory_order_release); return false; }
        return true;
    }
    bool isFailed() const noexcept { return failed.load (std::memory_order_acquire); }
    bool isOpen() const noexcept { return opened && ! isFailed(); } // control thread only
    void markDisconnected() noexcept { failed.store (true, std::memory_order_release); }
    uint64_t refusedCount() const noexcept { return refused.load (std::memory_order_relaxed); }
    uint64_t deliveredCount() const noexcept { return delivered.load (std::memory_order_relaxed); }
    uint64_t acknowledgedPanic() const noexcept { return panicAck.load (std::memory_order_acquire); }
    int64_t latenessNs() const noexcept { return maxLatenessNs.load (std::memory_order_relaxed); }
    uint64_t observerLost() const noexcept { return observerDropped.load (std::memory_order_relaxed); }
    bool popSent (SentPacket& result) noexcept { return sent.pop (result); }
    void holdForTest (bool on) noexcept { if (virtualPort) testHold.store (on, std::memory_order_release); }
    bool isHeldForTest() const noexcept { return held.load (std::memory_order_acquire); }
};
}
