// Hardware sends are owned by a worker, never the audio callback. Configuration is control-thread only.
#pragma once
#include <juce_audio_devices/juce_audio_devices.h>
#include "MidiHandoff.h"
#include "MidiInputQueue.h"
#include <chrono>
#include <thread>
#include <memory>
#include <vector>
namespace mmmidi
{
struct OutputPacket { Event event; int64_t dueNs = 0; };
// MTC system messages (0xF1 dd quarter frame, 10-byte full-frame SysEx). Kept out of the RT Event struct: they come from
// the control thread (midiOutputSystem), never from the audio callback. dueNs is on the service host clock.
struct SystemPacket { std::array<uint8_t, 10> bytes {}; uint8_t size = 0; int64_t dueNs = 0; uint64_t epoch = 0; };
struct SentPacket { uint32_t eventId = 0; uint64_t generation = 0; int64_t dueNs = 0, sentNs = 0; std::array<uint8_t, 10> bytes {}; uint8_t size = 0; bool panic = false, system = false; };
// Exactly these shapes (ST6a adds MIDI clock): F1 dd (MTC quarter frame), F0 7F <dev> 01 01 hr mn sc fr F7 (MTC full frame, 7-bit
// data), F8/FA/FB/FC (clock, start, continue, stop) and F2 lo hi (song position pointer, 7-bit data).
inline bool validMtcSystemMessage (const uint8_t* b, int size) noexcept
{
    if (size == 1) return b[0] == 0xf8 || b[0] == 0xfa || b[0] == 0xfb || b[0] == 0xfc;
    if (size == 3) return b[0] == 0xf2 && b[1] < 0x80 && b[2] < 0x80;
    if (size == 2) return b[0] == 0xf1 && b[1] < 0x80;
    if (size != 10 || b[0] != 0xf0 || b[1] != 0x7f || b[3] != 0x01 || b[4] != 0x01 || b[9] != 0xf7) return false;
    for (int i = 2; i < 9; ++i) if (b[i] >= 0x80) return false;
    return true;
}
class PortOutput
{
    Handoff& source;
    int64_t (*hostClock)() noexcept;
    std::unique_ptr<juce::MidiOutput> port;
    InputQueue<OutputPacket, 1024> packets;
    InputQueue<SentPacket, 1024> sent;
    InputQueue<SystemPacket, 256> system;
    std::atomic<uint64_t> systemEpoch { 0 }, systemSent { 0 }, systemRefused { 0 };
    std::thread worker;
    bool virtualPort = false;
    std::atomic<bool> stopRequested { false }, failed { false };
    std::atomic<bool> activated { false };
    std::atomic<bool> testHold { false }, held { false };
    bool opened = false;
    std::atomic<uint64_t> refused { 0 }, delivered { 0 }, observerDropped { 0 }, panicAck { 0 };
    std::atomic<int64_t> maxLatenessNs { 0 };
    bool send (const uint8_t* bytes, int size, uint32_t eventId, uint64_t generation, int64_t dueNs, bool panic, bool sys = false)
    {
        const int64_t now = hostClock();
        bool ok = true;
        if (port) { const juce::MidiMessage message (bytes, size); ok = port->sendMessageNow (message); }
        if (! ok) failed.store (true, std::memory_order_release);
        if (virtualPort)
        {
            SentPacket packet; packet.eventId = eventId; packet.generation = generation; packet.dueNs = dueNs; packet.sentNs = now; packet.size = (uint8_t) size; packet.panic = panic; packet.system = sys;
            for (int i = 0; i < size; ++i) packet.bytes[(size_t) i] = bytes[i];
            if (! sent.push (packet)) observerDropped.fetch_add (1, std::memory_order_relaxed);
        }
        if (sys) { systemSent.fetch_add (ok ? 1 : 0, std::memory_order_relaxed); return ok; }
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
        bool havePending = false, haveSystem = false;
        OutputPacket pending;
        SystemPacket systemPending;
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
            // System messages are independent of the channel-event generation: their own epoch cancels stale ones, and every
            // due one is sent in queue order (the control thread enqueues them in time order).
            for (;;)
            {
                if (! haveSystem) haveSystem = system.pop (systemPending);
                if (! haveSystem) break;
                if (systemPending.epoch != systemEpoch.load (std::memory_order_acquire)) { haveSystem = false; continue; }
                if (hostClock() < systemPending.dueNs) break;
                send (systemPending.bytes.data(), systemPending.size, 0, 0, systemPending.dueNs, false, true);
                haveSystem = false;
            }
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
    // Control thread (midiOutputSystem). cancel = drop every not-yet-sent system message first (locate/stop), then queue
    // the new ones. Returns how many were queued; a full queue refuses the rest without failing the channel stream.
    int enqueueSystem (const std::vector<SystemPacket>& list, bool cancel) noexcept
    {
        if (failed.load (std::memory_order_acquire) || stopRequested.load (std::memory_order_acquire)) { systemRefused.fetch_add (list.size(), std::memory_order_relaxed); return 0; }
        const auto epoch = cancel ? systemEpoch.fetch_add (1, std::memory_order_acq_rel) + 1 : systemEpoch.load (std::memory_order_acquire);
        int queued = 0;
        for (auto packet : list)
        {
            packet.epoch = epoch;
            if (! system.push (packet)) { systemRefused.fetch_add (1, std::memory_order_relaxed); continue; }
            ++queued;
        }
        return queued;
    }
    uint64_t systemSentCount() const noexcept { return systemSent.load (std::memory_order_relaxed); }
    uint64_t systemRefusedCount() const noexcept { return systemRefused.load (std::memory_order_relaxed); }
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
