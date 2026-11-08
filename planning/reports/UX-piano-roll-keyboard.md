# UX-piano-roll-keyboard
Agent: claude
Result: partial

## Done
- `src/shared/music/pianoKeys.ts` (new, pure): `noteName` (sharps, C4 = 60), `isBlackPitch`, `keyLabel` (every white key named), `auditionKey`, `outOfScale`.
- `PianoRoll.tsx` key column + `pianoRoll.css`: white keys show note names (C rows bold), black keys darker and shorter, theme tokens only; a key lights while held and when a selected note uses its pitch; out-of-scale keys are dimmed when scale lock is on; tooltip and aria-label carry the note name.
- `test/pianoKeys.test.ts`: naming incl. sharps, audition note on/off, invalid pitch, out of scale.

## Checks
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/pianoKeys.test.ts test/pianoRoll.test.ts`: tests 10, pass 10, fail 0.
- `npm test`: tests 2877, pass 2876, fail 0, skipped 1.
- `npm run build`: ok.

## Not done (Manager stop / "No follow-up file" applies)
- Audible audition: the audio service has no live single-note path (`LiveInstruments` only plays a scored section). Adding one is an audio-engine/IPC change the task forbids. `auditionKey` emits note events to a sink that is currently `null`; the key only lights. Not faked as sound.
- Lighting keys for notes under the playhead.
- Edit-view screenshot (recompose music.png) not taken.

## Codex decision
Safest option: ship the visual keyboard and the tested audition command; leave the sink unwired rather than add engine IPC.
