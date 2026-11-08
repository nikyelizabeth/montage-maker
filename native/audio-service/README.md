# mm-audio-service (native)

D8b adds a dormant, opt-in JUCE-free mono-source boundary inside the EXISTING mixer. Default/service/offline Engines still refuse source graphs; no Main/protocol/UI route is enabled. Once-per-segment raw-identity caching avoids double DSP advance across graph crossfades; immutable graph ownership reclaims sources only on control side. Read [the exact ownership/context/failure and inherited dry-outgoing-FX contract](../../docs/spec/2026-11-06-instrument-graph-source.md). Actual JUCE tests exercise this mixer boundary, not production service/offline playback.

D8a adds optional expected-generation Queue/Handoff consumption, not a production synth route. An old owner cannot consume replacement events; valid device frames advance the global clock even when ownership refuses. A future caller must mute/discard on false and solve DSP/graph lifetime separately. Normal process/output/input paths are unchanged. Read [the exact ownership/clock/test contract](../../docs/spec/2026-11-06-midi-expected-generation.md). Deterministic race barriers exist only in mm_midi_test; normal API absence assertions compile in the separate, unlinked mm_synth_api_check object target to avoid mixing macro-dependent class definitions in one program.

D8 adds an **unexposed** JUCE-based `PolySynth.h` DSP leaf and `mm-synth-test`, not a production instrument consumer. Main.cpp/RtEngine/protocol/normal MIDI availability are unchanged. Fixed32voices, one-shot single-owner preparation and explicit interruption/refusal are tested with real JUCE ADSR/nonlocking filter/smoothing. The Handoff test adapter is compiled only with `MM_SYNTH_TEST_ADAPTER`; all publication/cancel/render operations must be serialized. It proves block/adapter parity and before-callback cancellation only, not concurrent replacement isolation or production live/offline parity. Read [the precise DSP/generation contract](../../docs/spec/2026-11-06-poly-synth-dsp.md) before any integration. Future integration must remain inside the existing track/master/insert engine and solve graph voice/crossfade lifetime; no post-master second renderer. Run `build/Release/mm-synth-test.exe` or `node --import ./test/ts-hooks.mjs --test test/polySynthNative.test.ts` after `npm run build:native`.

Current D3b checkpoint: protocol7 adds control-thread input leases (`midiInputLease`/`midiInputAck`) with fixed128-packet retention until durable main-writer acknowledgement. Repeated reads return the same packets/token; repeated previous acknowledgements never release a newer batch. Pending leases prevent destructive pulls, new capture and stream deletion. Callback rings/RT behavior stay unchanged; native MIDI test checks no-allocation plus retained read/ack semantics. Actual MIDI recording controller/UI remains unfinished; older protocol6 requests still negotiate independently.

C++17, JUCE 9.0.5 (vendored). Build: `npm run build:native` (also builds `mm-rt-test`). Details: `docs/DAW-AUDIO-SERVICE.md`.

- `src/Main.cpp`: pipe protocol, device setup, the device callback (calls `mmrt::Engine::render`).
- `src/RtEngine.h`: the real-time core (queue, graph, transport, mixer) and its control-side `Controller`. No JUCE: it is also compiled into `test/rt_test.cpp`.
- `test/rt_test.cpp`: headless tests on a fixed clock, with a global `operator new` that counts allocations made inside the callback.

## Real-time rules (review checklist for anything called from the audio thread)

DAW-D1/D1a: `MidiQueue.h` is a bounded SPSC core, integrated through `MidiHandoff.h` into the service callback and protocol6. Normal builds refuse enqueue until a real sound/output consumer exists; test-hooks builds use a fixed observer. `mm-midi-test` verifies exact block offsets, late-event reporting, whole-batch refusal and200,000-event concurrent order; push/dispatch/handoff allocation count remains unchanged. The single producer serializes events by monotonic output sample; musical loops/seeks must be converted by the future scheduler. Capacity is1,024 events; malformed/out-of-order/full batches are refused atomically and counted. A future recording caller must treat refusal as a recoverable capture failure, never silently discard it. No MIDI device or sound-producing feature is exposed by this checkpoint.

Audio thread = `Engine::render` and everything it calls (`renderBlock`, `renderSegment`, `mixGraph`, `fillClip`, `drain`, `apply*`), plus the JUCE callback in `Main.cpp`.

1. No locks, no `std::mutex`, no waiting, no `sleep`, no condition variables, no futex-style atomics waits.
2. No allocation or deallocation: no `new`/`delete`, no `std::vector` growth/construction, no `std::string`, no `juce::String`/`juce::var`, no exceptions. Scratch buffers are members sized at construction (`kMaxBlock`).
3. No I/O: no pipe, file, log or `printf`. Results go out through atomics (`stats()`), read by the control thread, which sends events.
4. No unbounded loops: every loop is bounded by a constant (`kMaxTracks`, `kPendingCapacity`, the block size) or by the immutable graph's own size (limits enforced when the graph is built: 64 tracks, 256 clips/track, 2048 clips).
5. Graphs are immutable once published. The audio thread never frees one; the control thread frees it after `currentGen()/fadingGen()` show it is unused (`Controller::reclaim`).
6. Shared data crosses threads only through the SPSC ring (single producer: the control thread; single consumer: the callback, or the control thread itself while `driven()` is false) and atomics.
7. Everything time-dependent is a function of the absolute output sample count, never of the callback size (block-size independence is tested bit for bit).
8. Every value that arrives over the pipe is range-checked before it enters the queue (`parseGraph`, `validateEngineRequest`, `Controller::*`).

How it is checked: `rt_test` fails if `render()` allocates (counting `operator new` while `RtGuard` is active; covers rendering, command application, looping and crossfades). Locks, I/O and unbounded loops are checked by review against the list above; add the file/function to this list when new code joins the callback.


## Service capabilities (spawn flags)

DAW-D8c-F1: instrument playback schedules the audio transport at the seeded MIDI output-clock origin. An immediate Stop supersedes older pending Play commands; explicitly timed Stops retain timeline ordering. The bounded RT drain removes only Play commands, preserves graph ownership and allocates nothing. Test-only `captureRead` reports `firstNonZeroLeft`/`firstNonZeroRight` (-1 for silence) on the manual null clock for sample-onset comparisons.

`--test-hooks` enables virtual MIDI test devices, midiTestRead, manual null clock and test recording (tests only). `--instruments` is the product capability for the built-in instrument path (instrumentPrepare/Activate/Retire/Status and `renderOffline.instruments`); Main passes it when Music Studio is on and it does not enable any test device. Without either, those messages answer "instruments are off". A track entry of `instrumentPrepare` is `{id, track, voice?}` (synth) or `{id, track, sampler:{voices?, zones:[{clip, lowNote?, highNote?, lowVel?, highVel?, rrIndex?, rootNote?, tuneCents?, startOffset?, gain?, attack?, decay?, sustain?, release?}]}}` (sampler, never both): zones carry already-loaded `loadClip` handles (no paths or bytes), the service resolves them against its ClipStore, reserves each distinct clip once against `SamplerBudget` (cap = kMaxStoreFrames/4, "sampler memory limit reached" on overflow) and releases the reservation on retire or any failed prepare.

## Module contract (EN-2)

Ownership: native real-time audio maintainers. Public boundary: versioned shared audio protocol via the main audio client; entry points Main.cpp/RtEngine.h and bounded MIDI queue/handoff. Permitted dependencies: internal native core, JUCE and reviewed native support. Forbidden: renderer/UI imports, profile keys/files, blocking broker work in the callback. Product controls/decoder threads resolve inputs; no ambient profile authority.

Keep the real-time invariants above. Tests: npm run build:native, npm run test:native, npm run test:rt and targeted capture/MIDI fixtures. Common failures: callback allocation/locks/I/O, queue overflow silently losing capture, stale generation delivery, device loss and teardown ownership. Read docs/DAW-AUDIO-SERVICE.md and exact changed core headers first; preserve bounded queues and failure acknowledgement; prove recovery and actual callback guards. Never remove a needed project/recording recovery fallback. Adoption of a new native engine requires its separate owner gate; changing tooling never authorizes a migration. Regenerate docs/MAP.md after source/contract changes.
