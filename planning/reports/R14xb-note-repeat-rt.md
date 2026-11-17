# R14xb-note-repeat-rt

Agent: claude-opus
Result: done
Release: 1.6.14
Lane: A
Patent: none known (held-note musical retrigger; pre-2010 sampler convention). No section-E music-analysis form built.

## What / why

Lane B's note repeat (R14x) schedules repeats with host timers in TypeScript. This task gives the engine its own repeater so
repeats are timed in output samples on the audio thread, the same clock the instrument host's mailboxes use.

- `native/audio-service/src/NoteRepeat.h` (new):
  - `mmrepeat::Musical`: the same settings as `NoteRepeatSettings` (rate label index, swing 0..100, gate 1..100, velocity follow,
    fixed velocity 1..127) plus `bpm` (1..999) and the wire instrument `track` it applies to.
  - `mmrepeat::Cell`: single-writer seqlock snapshot. The control thread publishes; the audio thread reads once per span, no
    waiting and no retry loop (a torn read keeps the previous settings for that span).
  - `mmrepeat::Repeater`: audio-thread only, fixed 16 held-note table, no allocation. Hit 0 sounds at the note-on, odd hits are
    swung by swing% of the step, each hit lasts gate% of the step (never past the next hit), and the note-off ends the run at once.
    Same rules as `planNoteRepeatHits` in `src/shared/music/noteRepeat.ts`. Rate/swing/gate changes apply from the next hit.
    Disabling it or switching the target track ends held runs with a note-off at the next span. A 17th held note passes through
    unrepeated and is counted.
- `SourceHost::dispatch` takes an optional `const mmrepeat::Cell*` (default nullptr = unchanged behaviour). For hosted instrument
  tracks, generated hits are flushed before each queue event and at span end, so mailbox order stays time-sorted. The cancel funnel
  (stop/locate/rebind) and a refused or stale owner drop held runs. The offline render feed does not pass a cell, so repeat is
  live-only.
- `Main.cpp`: new request `noteRepeatSet { enabled, track, rate, swing, gate, velocityFollow, fixedVelocity, bpm }`. Every field is
  required and range-checked, and it uses the current protocol version 42 (new request only, so no protocol bump, which the manager
  preferred). The engine holds an `mmrepeat::Cell` that survives host replacement, and the callback passes it to the published
  host's dispatch.
- Checkpoint 3 (16-levels filter): the built-in synth has no filter CC path (it handles only CC 1/7/11/64/120/121/123), so the
  0..1 filter amount stays control-plane metadata, as the task allows. No new CC mapping was invented.
- Video-only projects: unchanged. Nothing here starts the audio service. The repeater runs only inside a published instrument host.

## RT safety

The audio thread does no IPC, disk, locks, allocation or waits. The new test checks that the RT allocation counter stays at zero
across all repeat spans (`note repeat allocates nothing on the audio thread`), and the binary reports `RT allocations=0 deallocations=0`.

## Tests

New block in `native/audio-service/test/source_host_test.h` (target `mm_synth_test`, run by `test/polySynthNative.test.ts`):
cell round-trip and refusals (no track, bad rate, gate 0, bpm 0), unpublished = off, no repeat = 2 events, 1/16 at 120 bpm =
4 hits plus 8 routed events, gate-50 silence gaps, no hit after release, sample-exact timing across device block sizes
64/480/512/1000, swing 50 (odd hits delayed; hit 3 falls after release, so 3 hits), non-target track never repeated, disabling
mid-hold, the cancel funnel, and zero RT allocations.

- `node --import ./test/ts-hooks.mjs --test test/polySynthNative.test.ts`: **1/1 pass** (`RT allocations=0 deallocations=0`).
  First runs failed in the NEW test only: a test buffer overrun (fixed: last span clamped), then my wrong swing expectation (fixed
  to 3 hits; the engine was right).
- `cmake --build native/audio-service/build --config Release --target mm_audio_service`: builds.
- `npm run typecheck`: pass (no TS changed).
- `npm run test:native`: **128 tests, 126 pass, 0 fail, 2 skipped**.
- Full `npm test` (once, before the commit): **5768 tests, 5758 pass, 0 fail, 10 skipped**.

Not covered: there is no service-level IPC test for `noteRepeatSet`, because `test/` is outside this task's Owns. The follow-up adds
one together with the TS wiring.

## Follow-ups

- `planning/queue-b/R14xbb-note-repeat-engine-wiring.md` (lane B, TS): `noteRepeatSet` in `src/shared/audioProtocol.ts`
  (type, fields, requiredVersion 42), a main IPC that publishes the Labs settings plus project bpm plus the live instrument track,
  and the store using the engine path instead of `NoteRepeatScheduler` when the engine is up (host timers stay as the fallback),
  plus a service-level test.

## Decisions

- No protocol bump; the request is new and native-only until the TS side sends it.
- Repeat applies to note events of ONE target instrument track. The control plane picks the live-play track.
- The filter amount stays metadata (no existing filter CC path).
