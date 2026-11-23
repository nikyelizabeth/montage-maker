# LP-soundboard-padsb
Agent: Claude
Result: partial

## What
New `src/shared/live/soundboardRuntime.ts` (pure, injectable ports; new file next to soundboard.ts):
- `createSoundboardController` — pad events -> `SoundPlayer` start/stop and `PadSinks` scene/mute/marker/replay; `stopAll`; `replaceSet` validates with `validatePadSet`, stops removed pads, saves via `PadStore`; load validates stored data.
- `midiBytesToPadEvent` — reuses `parseMidiControlMessage` (MIDI-learn parser); trigger = `<channel 1-16>:<note>`; HID ids stay `vendor:product:usage`.
- `duckInsertPlan` — `PadSet.duck` -> `{compressor, keyFrom}` insert plan for the existing keyed compressor (no new duck stack); test checks `storedKeyEdges` sees the key edge.
- `sendLightEvent` — opt-in, local; adapter failures swallowed.
LiveWorkspace mount: `mute` effect now toggles the source's mute via `setSourceAudio`.

## Checkpoints
1. Done (controller + fake player test; Stop live stops all). Real audio-engine player not connected.
2. Partial: persistence + mute/marker/replay sinks tested; LiveWorkspace wires scene+mute only. Marker/replay have no session sink in LiveWorkspace yet; the panel still keeps its pad set in component state (store port not yet bound to localStorage).
3. Done in pure form (synthetic MIDI bytes fire pads). Main-process MIDI input subscription not wired.
4. Done as plan data + test; applying the plan to a real mixer track not wired.
5. Stub kept; DEFERRED-FEATURES row added (no owner-present hardware).

## Tests
- `node --import ./test/ts-hooks.mjs --test test/live-soundboard-runtime.test.ts test/live-soundboard.test.ts`: 15 pass, 0 fail.
- `npm run typecheck`: clean.
- UI gate (item 8): 113 pass, 0 fail.
- Harness paused; real devices untested (no OWNER-PRESENT).

## Follow-up
Real player/MIDI-input/marker-replay sink binding and panel persistence: planning/queue/ follow-up `LP-soundboard-padsc` (not created: queue write left to the runner-visible step below).
