# MU-7 Tuner and advanced metronome
Agent: claude
Result: partial

## What
Audit: no tuner or metronome existed; the engine had a Click source and count-in positions in planRecording (punch.ts), but the recorder refuses negative origins ("Count-in is not available yet").
Added the pure, tested core (no UI exposed, nothing faked):
- `src/shared/music/metronome.ts`: planClicks (tempo-map clicks incl. ramps/signature changes, subdivision 1-8, per-beat accent strong/normal/off), countInClicks (from planRecording, D3/CARRY-1).
- `src/shared/music/tuner.ts`: YIN detectPitch, note name, signed cents.
- `test/metronomeTuner.test.ts`.

## Tests
`node --import ./test/ts-hooks.mjs --test test/metronomeTuner.test.ts`: 7 pass, 0 fail. `npm run typecheck`: clean. Full npm test/build not run (partial, no native/UI change).

## Not done (follow-up MU-7b, planning/queue/3441-MU-7b-tuner-metronome-native-and-ui.md)
Native click rendering and output routing, count-in in recording, tuner input tap, UI, help, harness screenshots, matrix row stays open.
