# MIDI expected-generation consumption prerequisite

DAW-D8a adds optional `Queue::dispatchExpected` and `Handoff::processExpected` APIs. They are not used by Main.cpp, RtEngine or PolySynth. Existing `dispatch`/`process`, hardware output, observer, input capture and encrypted journal contracts are unchanged. No instrument or recording control becomes available.

## Ownership and finite work

One serialized control producer owns enqueue/cancel; exactly one consumer owns dispatch and the Handoff device clock. The optional APIs do not permit a second consumer or concurrent calls to normal and expected processing. Expected generation must be positive. Invalid clock/frame ranges refuse without advancing time.

The consumer checks its expected owner, snapshots a published prefix of at most1,024 events and checks ownership before every event and after each callback. A newer-generation event is never consumed by an old owner. Stale older events may be removed by a current owner and counted as cancelled. Only the inspected old prefix is published as read; producer cancellation never rewrites consumer indices. Matching events retain FIFO/equal-offset order and half-open `[start,end)` offsets; late events use offset0 and increment the existing counter. Whole-batch enqueue refusal remains atomic.

`false` means refusal/ownership change. The future host **must discard or mute that block and resolve its voice lifetime**. A callback may already have run when cancellation occurs. This API does not revoke already-rendered samples, implement DSP panic, establish security authority or make the final ownership check atomic with an external output device. It must never be represented as a protected-project lock barrier.

For valid device frames, `processExpected` advances the single global output clock even on wrong-owner refusal. It acknowledges only a successful expected dispatch, never a replacement owner merely because that owner exists. Observer publication stays bounded; existing `popObserved` drops cancelled generations. The host must not call another processing route for the same device frames.

## Evidence and build isolation

Deterministic test-only hooks force cancellation/replacement exactly between precheck and snapshot, and during a callback. Fixtures prove replacement retention/exactly-once next-owner delivery, half-open boundaries, wrong-owner/full refusal, late/cancelled counters, observer filtering and clock/acknowledgement behavior. Those barrier fixtures intentionally synchronize test-driver threads; they are **not** RT wait evidence. `MM_MIDI_TEST_HOOKS` is defined only for `mm_midi_test`; the production instantiation has an inline no-op hook.

The production expected method separately passes200,000 ordered SPSC events with guarded ordinary/array/sized/aligned allocations and deallocations both0. Review establishes bounded work/no waits/locks/I/O separately from counters. Normal-API static assertions compile in a separate, unlinked `mm_synth_api_check` object target without either test macro, avoiding ODR violations from linking differing header class definitions into one executable. They prove both the MIDI hook and serialized synth adapter are absent from normal API builds.

## Remaining gate

The PolySynth serialized test adapter is unchanged and still must not be used in production. Integrating this optional primitive requires a separately reviewed owner/voice lifecycle and existing per-track graph/gain/pan/master/insert route, with no double advance during graph crossfade. Main authority, stop/locate/loop/chase, panic/mute, device failure/rate change, actual-service live/offline parity/load and truthful UI/help/protected persistence remain D8b. D3 recording durability remains independent. This is a queue prerequisite, not completed concurrent production synthesis.
