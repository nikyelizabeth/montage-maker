# R12b-retrospective-midi-record — report
Agent: claude-opus
Result: done (engine scope: cp1 RT ring + protocol, cp2 engine contract). The manager addendum (Capture button + `music.captureMidi` registration) moved to the combined follow-up `planning/queue/R12b-retrospective-midi-record-b.md`: lane B task 3613m (the planned owner of the Labs UI) does not exist anywhere in planning/, and the button needs a main-side host (routing, transport mapping, lock disposal) that would otherwise be a mock. Shipping a button without it would be a faked feature; it stays dark.

## What / why
Retrospective MIDI ("Capture MIDI") needs the engine to remember recent input even when nothing records. Before this task only the pure TS model existed (`src/shared/music/retrospectiveMidi.ts`); MIDI input outside a take was only counted, never kept.

### cp1 — native ring + protocol 40
- `native/audio-service/src/MidiRetroRing.h` (new): fixed 8192-packet overwrite-oldest RAM ring per input. Producer = MIDI backend callback (not the audio thread; JUCE callbacks need not be serialised): wait-free, one `fetch_add`, a single compare-exchange attempt, atomic word stores, per-slot seqlock publish (odd while writing, `2*pos+2` when done). A writer lapped while preempted drops its own packet (counted as `collisions`) so the newest data wins and a slot can never get stuck; readers never see torn or overwritten packets. Control-thread reads are non-destructive and paged by sequence number; clear = floor (no slot writes).
- `MidiPortInput.h`: `PortInput` owns `RetroRing<8192> retro`; the callback pushes valid channel-voice messages when history is on, independent of capture (history never starts, fills, refuses or interrupts a take; behaviour with history off is unchanged). Closing/losing a port clears its history.
- `Main.cpp`: protocol 40 `midiRetroSet {deviceId,on}` (on/off both start empty), `midiRetroRead {deviceId,since}` (≤256 packets `{seq,data,deviceTimeSeconds,receivedDeviceTimeSeconds,receivedHostNs}`, `next/end/oldest/skipped/collisions/capacity/nowHostNs`), `midiRetroClear {deviceId}`; strict field lists, `since` range-checked.
- `src/shared/audioProtocol.ts`: `PROTOCOL_VERSION = 40`, `RETRO_MIDI_PROTOCOL`, request types, field lists, validation.

### cp2 — engine contract
- `src/shared/music/retrospectiveMidiWire.ts` (new): `parseRetroRead` (refuses malformed replies whole), `retroOutputSample` (same mapping as `midiInputSample`, but events up to 10 min old are allowed; the anchor itself must still be fresh), `RetroMidiFeed` (serialised control-side pump: routes input→track switch native history on/off, poll pages every input to its end, merges inputs in time order into `RetrospectiveMidiRings`, `clear()` for locate, `dispose()` for lock/close/quit clears RAM rings synchronously first).

## Decisions
- Touched `Main.cpp` and `audioProtocol.ts` outside the literal `Owns` globs: a protocol message cannot exist without them; edits are additive and limited to the three new messages + version bump.
- Ring capacity 8192 = `RETRO_RING_PACKETS`; memory ~320 KB per selected input, fixed at port creation (never allocated in the callback).
- 10-minute placement window for history (vs 10 s for takes): the device/host clocks are the same monotonic clock; drift over minutes is sub-millisecond-scale for a retrospective phrase.
- No automation allow-list change. No RT (audio-thread) code changed, so no RT soak.

## Tests (real output)
- `npm run build:native`: ok (all targets incl. mm-midi-test, mm-audio-service).
- `node --import ./test/ts-hooks.mjs --test test/midiQueue.test.ts` (runs mm-midi-test, now also asserts "Retrospective MIDI history: off by default, overwrite-oldest, non-destructive paged reads, clear, 4-producer torn-read stress, callback allocations=0"): pass 1/1.
- `test/retrospectiveMidiWire.test.ts`: 7/7 pass, including the real service (test input inject → history read non-destructively, take queue stays empty, capture builds notes [60, 64], clear, dispose → off, unselected input refused).
- `test/audioInserts.test.ts test/audioProtocol.test.ts test/retrospectiveMidi.test.ts test/midiQueue.test.ts`: 34/34 pass.
- `npm run typecheck`: clean.
- Full `npm test` (once, before the last commit): tests 5722, pass 5712, fail 0, skipped 10.
- `npm run test:native`: tests 128, pass 126, fail 0, skipped 2 (the ASIO matrix still logs the known ASIO4ALL probe crash, contained, test passes).
- `npm run build` not run: no renderer/UI/build change. `npm run help:offline:gen` (132 pages) and `npm run docs:map` regenerated.

## Follow-ups
- `planning/queue/R12b-retrospective-midi-record-b.md`: main host (routing, transport mapping, locate clear, lock dispose), `music.captureMidi` + Capture button, help/harness/COVERAGE.

## Manager: delete
- none
