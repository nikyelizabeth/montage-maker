#include "MidiQueue.h"
#include "MidiHandoff.h"
#include "MidiInputQueue.h"
#include "MidiInputLease.h"
#include "MidiSyncInput.h"
#include <atomic>
#include <cstdlib>
#include <iostream>
#include <new>
#include <thread>
#ifdef _WIN32
#include <malloc.h>
#endif

static std::atomic<size_t> allocations { 0 };
static thread_local bool rtMemoryGuard = false;
static std::atomic<size_t> rtAllocations { 0 }, rtDeallocations { 0 };
void* operator new (size_t n) { allocations.fetch_add (1); if (rtMemoryGuard) rtAllocations.fetch_add (1); if (auto* p = std::malloc (n ? n : 1)) return p; throw std::bad_alloc(); }
void* operator new[] (size_t n) { return ::operator new (n); }
void operator delete (void* p) noexcept { if (p && rtMemoryGuard) rtDeallocations.fetch_add (1); std::free (p); }
void operator delete[] (void* p) noexcept { ::operator delete (p); }
void operator delete (void* p, size_t) noexcept { ::operator delete (p); }
void operator delete[] (void* p, size_t) noexcept { ::operator delete (p); }
void* operator new (size_t n, std::align_val_t a)
{
    allocations.fetch_add (1); if (rtMemoryGuard) rtAllocations.fetch_add (1);
#ifdef _WIN32
    if (auto* p = _aligned_malloc (n ? n : 1,size_t (a))) return p;
#else
    const auto alignment = size_t (a); if (auto* p = std::aligned_alloc (alignment,((n ? n : 1)+alignment-1)/alignment*alignment)) return p;
#endif
    throw std::bad_alloc();
}
void* operator new[] (size_t n, std::align_val_t a) { return ::operator new (n,a); }
void operator delete (void* p, std::align_val_t) noexcept
{
    if (p && rtMemoryGuard) rtDeallocations.fetch_add (1);
#ifdef _WIN32
    _aligned_free (p);
#else
    std::free (p);
#endif
}
void operator delete[] (void* p, std::align_val_t a) noexcept { ::operator delete (p,a); }
void operator delete (void* p, size_t, std::align_val_t a) noexcept { ::operator delete (p,a); }
void operator delete[] (void* p, size_t, std::align_val_t a) noexcept { ::operator delete (p,a); }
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
    InputQueue<Event, 1024> workerQueue;
    Event routed { 64, 1, 101, Kind::NoteOn, 0, 60, 100 };
    check (handoff.pushBatch (&routed, 1));
    const auto beforeRoute = allocations.load();
    handoff.process (64, false, [&] (const Event& event, int offset) noexcept { check (offset == 0 && workerQueue.push (event)); });
    Event sent;
    check (workerQueue.pop (sent) && sent.id == 101 && allocations.load() == beforeRoute);
    Queue cancellation;
    Event future { 1000000, 1, 1, Kind::NoteOn, 0, 60, 100 };
    check (cancellation.pushBatch (&future, 1));
    cancellation.cancel();
    Event immediate { 64, 1, 2, Kind::NoteOn, 0, 60, 100 };
    check (cancellation.pushBatch (&immediate, 1));
    count = 0;
    cancellation.dispatch (64, 64, [&] (const Event& e, int offset) noexcept { check (e.id == 2 && offset == 0); ++count; });
    check (count == 1 && cancellation.cancelledEvents() == 1);
    Event staleObserved { 128, 1, 100, Kind::NoteOn, 0, 60, 100 };
    check (handoff.pushBatch (&staleObserved, 1));
    handoff.process (64, true);
    const auto newGeneration = handoff.cancel();
    check (! handoff.popObserved (readback));
    handoff.process (64, true);
    check (handoff.acknowledgedGeneration() == newGeneration);
    InputQueue<uint32_t, 1024> input;
    const auto inputAllocations = allocations.load();
    for (uint32_t i = 0; i < 1024; ++i) check (input.push (i));
    check (! input.push (9999));
    for (uint32_t i = 0; i < 1024; ++i) { uint32_t v = 0; check (input.pop (v) && v == i); }
    uint32_t empty = 0; check (! input.pop (empty));
    check (allocations.load() == inputAllocations);
    std::array<std::thread, 2> producers;
    for (uint32_t p = 0; p < 2; ++p) producers[p] = std::thread ([&, p] {
        for (uint32_t i = 0; i < 50000; ++i) {
            const uint32_t value = p * 50000 + i;
            while (! input.push (value)) std::this_thread::yield(); // harness retries; real callbacks interrupt
        }
    });
    std::array<uint32_t, 2> next {};
    uint32_t inputCount = 0;
    while (inputCount < 100000) {
        uint32_t v = 0;
        if (input.pop (v)) { const auto p = v / 50000; check (p < 2 && v % 50000 == next[p]++); ++inputCount; }
    }
    for (auto& p : producers) p.join();
    InputQueue<uint32_t, 1024> leasedInput;
    InputLease<uint32_t> lease;
    for (uint32_t i = 0; i < 200; ++i) check (leasedInput.push (i));
    const auto leaseAllocations = allocations.load();
    auto pull = [&] (uint32_t& value) noexcept { return leasedInput.pop (value); };
    check (lease.read (pull) && lease.size() == 128 && lease.token() == 1);
    check (! lease.ack (2) && ! lease.ack (0));
    check (lease.read (pull) && lease.token() == 1 && lease.at (127) == 127);
    check (lease.ack (1) && lease.ack (1));
    check (lease.read (pull) && lease.size() == 72 && lease.token() == 2 && lease.at (0) == 128);
    check (lease.ack (1) && lease.size() == 72 && lease.token() == 2); // old ack cannot erase newer data
    check (lease.ack (2) && lease.read (pull) && lease.size() == 0 && lease.token() == 0);
    check (allocations.load() == leaseAllocations);
    // Exact old precheck -> producer cancellation/publication -> snapshot race.
    // Waiting is ONLY this compile-time test hook, never the shipping dispatch.
    {
        Queue expected;
        Event old {0,1,11,Kind::NoteOn,0,60,100}, replacement {0,1,22,Kind::NoteOn,0,62,100};
        check (expected.pushBatch (&old,1)); const auto owner = expected.generation();
        std::atomic<int> stage {0}; uint64_t nextOwner = 0;
        std::thread publish ([&] { while (stage.load (std::memory_order_acquire) != 1) std::this_thread::yield(); nextOwner = expected.cancel(); check (expected.pushBatch (&replacement,1)); stage.store (2,std::memory_order_release); });
        int got = 0;
        const bool current = expected.dispatchExpectedForTest (owner,0,64,[&] (const Event&,int) noexcept { ++got; },[&]() noexcept {stage.store (1,std::memory_order_release);while(stage.load (std::memory_order_acquire)!=2)std::this_thread::yield();});
        publish.join();
        check (!current && got==0 && expected.consumedEvents()==0 && expected.cancelledEvents()==0);
        rtMemoryGuard=true;
        const bool adopted = expected.dispatchExpected (nextOwner,0,64,[&] (const Event& e,int offset) noexcept {check(e.id==22&&offset==0);++got;});
        rtMemoryGuard=false;
        check(adopted&&got==1&&expected.consumedEvents()==1&&expected.cancelledEvents()==1);
        check(expected.dispatchExpected(nextOwner,64,64,[&](const Event&,int)noexcept{++got;})&&got==1);
    }
    // Cancellation after one callback leaves its old-prefix remainder plus the
    // replacement for the next owner, despite the old published-prefix snapshot.
    {
        Queue expected; Event old[] {{0,1,1,Kind::NoteOn,0,60,100},{1,1,2,Kind::NoteOff,0,60,0}}, replacement {0,1,3,Kind::NoteOn,0,61,100};
        check(expected.pushBatch(old,2));const auto owner=expected.generation();std::atomic<int> stage{0};uint64_t nextOwner=0;
        std::thread publish([&]{while(stage.load(std::memory_order_acquire)!=1)std::this_thread::yield();nextOwner=expected.cancel();check(expected.pushBatch(&replacement,1));stage.store(2,std::memory_order_release);});
        int got=0;const bool current=expected.dispatchExpected(owner,0,64,[&](const Event&e,int)noexcept{check(e.id==1);++got;stage.store(1,std::memory_order_release);while(stage.load(std::memory_order_acquire)!=2)std::this_thread::yield();});
        publish.join();check(!current&&got==1&&expected.consumedEvents()==1);
        check(expected.dispatchExpected(nextOwner,0,64,[&](const Event&e,int)noexcept{check(e.id==3);++got;}));check(got==2&&expected.cancelledEvents()==1);
    }
    {
        Handoff owned;Event e{0,1,77,Kind::NoteOn,0,60,100};check(owned.pushBatch(&e,1));const auto nextOwner=owned.cancel();
        Event replacement{0,1,88,Kind::NoteOn,0,61,100};check(owned.pushBatch(&replacement,1));int got=0;
        rtMemoryGuard=true;
        const bool refused=owned.processExpected(64,nextOwner-1,true,[&](const Event&,int)noexcept{++got;});
        rtMemoryGuard=false;
        check(!refused&&got==0&&owned.outputClock()==64&&owned.acknowledgedGeneration()==nextOwner-1);
        check(!owned.popObserved(readback));
        rtMemoryGuard=true;
        const bool accepted=owned.processExpected(64,nextOwner,true,[&](const Event&event,int offset)noexcept{check(event.id==88&&offset==0);++got;});
        rtMemoryGuard=false;
        check(accepted&&got==1&&owned.outputClock()==128&&owned.acknowledgedGeneration()==nextOwner&&owned.lateEvents()==1&&owned.cancelledEvents()==1);
        check(owned.popObserved(readback)&&readback.event.id==88);check(!owned.popObserved(readback));
        check(!owned.processExpected(0,nextOwner,false,[](const Event&,int)noexcept{})&&owned.outputClock()==128);
        check(!owned.processExpected(64,0,false,[](const Event&,int)noexcept{})&&owned.outputClock()==128);
        check(!owned.processExpected(4097,nextOwner,false,[](const Event&,int)noexcept{})&&owned.outputClock()==128);
    }
    // Production API stress, with no test barrier/hook in the guarded consumer.
    {
        Queue timing; Event edges[]{{63,1,1,Kind::NoteOn,0,60,100},{64,1,2,Kind::NoteOff,0,60,0}};check(timing.pushBatch(edges,2));int got=0;
        rtMemoryGuard=true;
        check(timing.dispatchExpected(1,0,64,[&](const Event&e,int offset)noexcept{check(e.id==1&&offset==63);++got;}));
        check(timing.dispatchExpected(1,64,64,[&](const Event&e,int offset)noexcept{check(e.id==2&&offset==0);++got;}));
        rtMemoryGuard=false;check(got==2&&timing.lateEvents()==0);
        Queue full;check(full.pushBatch(flood.data(),flood.size()));check(!full.pushBatch(&overflow,1));
        check(!full.dispatchExpected(2,500,64,[](const Event&,int)noexcept{}));check(!full.dispatchExpected(1,500,0,[](const Event&,int)noexcept{}));check(full.consumedEvents()==0);
        got=0;rtMemoryGuard=true;check(full.dispatchExpected(1,500,64,[&](const Event&e,int)noexcept{check(e.id==uint32_t(got++));}));rtMemoryGuard=false;
        check(got==int(kCapacity)&&full.refusedBatches()==1&&full.consumedEvents()==kCapacity);
    }
    {
        Handoff owned;Event old{0,1,9,Kind::NoteOn,0,60,100},replacement{0,1,10,Kind::NoteOn,0,61,100};check(owned.pushBatch(&old,1));
        const auto owner=owned.generation();std::atomic<int>stage{0};uint64_t nextOwner=0;
        std::thread publish([&]{while(stage.load(std::memory_order_acquire)!=1)std::this_thread::yield();nextOwner=owned.cancel();check(owned.pushBatch(&replacement,1));stage.store(2,std::memory_order_release);});
        const bool accepted=owned.processExpected(64,owner,true,[&](const Event&e,int)noexcept{check(e.id==9);stage.store(1,std::memory_order_release);while(stage.load(std::memory_order_acquire)!=2)std::this_thread::yield();});
        publish.join();check(!accepted&&owned.outputClock()==64&&owned.acknowledgedGeneration()==owner&&!owned.popObserved(readback));
        rtMemoryGuard=true;check(owned.processExpected(64,nextOwner,true,[&](const Event&e,int)noexcept{check(e.id==10);}));rtMemoryGuard=false;
        check(owned.popObserved(readback)&&readback.event.id==10&&!owned.popObserved(readback));
    }
    {
        Queue expected;std::thread publish([&]{for(uint32_t i=0;i<total;++i){Event e{0,1,i,Kind::Control,0,1,uint16_t(i%128)};while(!expected.pushBatch(&e,1))std::this_thread::yield();}});
        uint32_t got=0;rtMemoryGuard=true;
        while(got<total)check(expected.dispatchExpected(1,0,64,[&](const Event&e,int offset)noexcept{check(e.id==got++&&offset==0);}));
        rtMemoryGuard=false;publish.join();check(expected.consumedEvents()==total);
    }
    // ST6a: clock/MTC sync input. The port callback path (offer) must not allocate; overflow is counted, never blocks.
    {
        SyncInput sync;
        const uint8_t clk[] { 0xf8 }, start[] { 0xfa }, qf[] { 0xf1, 0x25 }, spp[] { 0xf2, 0x10, 0x01 };
        const uint8_t full[] { 0xf0, 0x7f, 0x7f, 0x01, 0x01, 0x21, 0x3b, 0x3b, 0x1d, 0xf7 };
        const uint8_t badFull[] { 0xf0, 0x7f, 0x7f, 0x01, 0x02, 0x21, 0x3b, 0x3b, 0x1d, 0xf7 }; // wrong sub-id
        const uint8_t badQf[] { 0xf1, 0x80 }, note[] { 0x90, 60, 100 }, sens[] { 0xfe };
        check (isSyncMessage (clk, 1) && isSyncMessage (start, 1) && isSyncMessage (qf, 2) && isSyncMessage (spp, 3) && isSyncMessage (full, 10));
        check (! isSyncMessage (badFull, 10) && ! isSyncMessage (badQf, 2) && ! isSyncMessage (note, 3) && ! isSyncMessage (sens, 1) && ! isSyncMessage (nullptr, 1));
        rtMemoryGuard = true;
        check (sync.offer (clk, 1, 5) && ! sync.isEnabled()); // recognised but dropped while the follower is off
        rtMemoryGuard = false;
        SyncPacket got;
        check (! sync.pop (got) && sync.acceptedCount() == 0);
        sync.setEnabled (true);
        rtMemoryGuard = true;
        check (sync.offer (clk, 1, 10) && sync.offer (qf, 2, 20) && sync.offer (spp, 3, 30) && sync.offer (full, 10, 40) && ! sync.offer (note, 3, 50));
        rtMemoryGuard = false;
        check (sync.pop (got) && got.size == 1 && got.data[0] == 0xf8 && got.receivedHostNs == 10);
        check (sync.pop (got) && got.size == 2 && got.data[1] == 0x25 && got.receivedHostNs == 20);
        check (sync.pop (got) && got.size == 3 && got.data[2] == 0x01);
        check (sync.pop (got) && got.size == 10 && got.data[9] == 0xf7 && got.receivedHostNs == 40);
        check (! sync.pop (got) && sync.acceptedCount() == 4 && sync.droppedCount() == 0);
        rtMemoryGuard = true;
        for (int i = 0; i < 600; ++i) sync.offer (clk, 1, i); // 512 slots: the rest are counted, the callback never waits
        rtMemoryGuard = false;
        check (sync.droppedCount() == 600 - 512);
    }
    check(rtAllocations.load()==0&&rtDeallocations.load()==0);
    std::cout << "ST6a sync input: clock/MTC classification, off by default, bounded drop counting, callback allocations=0\n";
    std::cout << "Expected-generation dispatch: exact precheck/snapshot and mid-callback replacement retained; clock/observer/counters pass; 200000-event stress; RT allocations=0 deallocations=0\n";
    std::cout << "MIDI queue: timing, boundaries, no-allocation, whole-batch refusal, overflow and 200000-event SPSC pass\n";
}
