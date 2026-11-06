#include "MidiQueue.h"
#include "MidiHandoff.h"
#include <atomic>
#include <cstdlib>
#include <iostream>
#include <new>
#include <thread>

static std::atomic<size_t> allocations { 0 };
void* operator new (size_t n) { allocations.fetch_add (1); if (auto* p = std::malloc (n ? n : 1)) return p; throw std::bad_alloc(); }
void operator delete (void* p) noexcept { std::free (p); }
void operator delete (void* p, size_t) noexcept { std::free (p); }
static void check (bool pass) { if (! pass) { std::cerr << "MIDI queue assertion failed\n"; std::exit (1); } }
int main()
{
    using namespace mmmidi;
    Queue q;
    Event batch[] = { { 0, 1, 1, Kind::NoteOn, 0, 60, 100 }, { 255, 1, 2, Kind::Control, 0, 1, 64 }, { 256, 1, 3, Kind::NoteOff, 0, 60, 0 } };
    const auto before = allocations.load();
    check (q.pushBatch (batch, 3));
    int count = 0;
    q.dispatch (0, 256, [&] (const Event& e, int offset) noexcept { check (e.id == uint32_t (count + 1)); check (offset == (count == 0 ? 0 : 255)); ++count; });
    check (count == 2);
    q.dispatch (256, 64, [&] (const Event& e, int offset) noexcept { check (e.id == 3 && offset == 0); ++count; });
    check (count == 3 && allocations.load() == before);
    check (q.consumedEvents() == 3 && q.lateEvents() == 0);
    Event late { 300, 1, 4, Kind::NoteOn, 0, 60, 127 };
    check (q.pushBatch (&late, 1));
    q.dispatch (400, 64, [] (const Event&, int offset) noexcept { check (offset == 0); });
    check (q.lateEvents() == 1);
    Event backwards { 299, 1, 5, Kind::Control, 0, 0, 0 };
    check (! q.pushBatch (&backwards, 1));
    std::array<Event, kCapacity> flood;
    for (uint32_t i = 0; i < kCapacity; ++i) flood[i] = { 500, 1, i, Kind::NoteOn, 0, 60, 100 };
    check (q.pushBatch (flood.data(), flood.size()));
    Event overflow { 501, 1, 9, Kind::NoteOff, 0, 60, 0 };
    check (! q.pushBatch (&overflow, 1));
    count = 0;
    q.dispatch (500, 64, [&] (const Event& e, int) noexcept { check (e.id == uint32_t (count++)); });
    check (count == int (kCapacity) && q.refusedBatches() == 2);
    Event invalid[] = { { 600, 1, 10, Kind::NoteOn, 0, 60, 127 }, { 601, 1, 11, Kind::PitchBend, 0, 0, 16384 } };
    check (! q.pushBatch (invalid, 2));
    count = 0; q.dispatch (600, 64, [&] (const Event&, int) noexcept { ++count; }); check (count == 0);
    Queue concurrent;
    constexpr uint32_t total = 200000;
    std::thread producer ([&] {
        for (uint32_t i = 0; i < total; ++i) {
            Event e { 0, 1, i, Kind::Control, 0, 1, uint16_t (i % 128) };
            while (! concurrent.pushBatch (&e, 1)) std::this_thread::yield(); // producer is never the audio thread
        }
    });
    uint32_t received = 0;
    while (received < total) concurrent.dispatch (0, 64, [&] (const Event& e, int offset) noexcept { check (e.id == received++ && offset == 0); });
    producer.join();
    check (concurrent.consumedEvents() == total);
    Handoff handoff;
    Event observed { 0, 1, 99, Kind::NoteOn, 0, 60, 100 };
    const auto beforeHandoff = allocations.load();
    check (handoff.pushBatch (&observed, 1));
    handoff.process (64, true);
    Observed readback;
    check (handoff.popObserved (readback) && readback.event.id == 99 && readback.offset == 0);
    check (handoff.outputClock() == 64 && allocations.load() == beforeHandoff);
    Queue cancellation;
    Event future { 1000000, 1, 1, Kind::NoteOn, 0, 60, 100 };
    check (cancellation.pushBatch (&future, 1));
    cancellation.cancel();
    Event immediate { 64, 1, 2, Kind::NoteOn, 0, 60, 100 };
    check (cancellation.pushBatch (&immediate, 1));
    count = 0;
    cancellation.dispatch (64, 64, [&] (const Event& e, int offset) noexcept { check (e.id == 2 && offset == 0); ++count; });
    check (count == 1 && cancellation.cancelledEvents() == 1);
    Event staleObserved { 64, 1, 100, Kind::NoteOn, 0, 60, 100 };
    check (handoff.pushBatch (&staleObserved, 1));
    handoff.process (64, true);
    const auto newGeneration = handoff.cancel();
    check (! handoff.popObserved (readback));
    handoff.process (64, true);
    check (handoff.acknowledgedGeneration() == newGeneration);
    std::cout << "MIDI queue: timing, boundaries, no-allocation, whole-batch refusal, overflow and 200000-event SPSC pass\n";
}
