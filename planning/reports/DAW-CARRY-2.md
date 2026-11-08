# DAW-CARRY-2 report
Agent: Claude
Result: partial

## What / why
Audit: model fields (`parent`, `sends`, `invert`, `output`+routing matrix) and pure logic in `src/shared/music/mixer.ts` exist and are tested, but only tests consume them. `RtEngine.h` has per-track insert chains and master only; offline render ignores sends/buses/outputs. A real graph in the native engine plus render parity exceeds a safe 1-3h checkpoint, so it is split.

Done this checkpoint (touched: `src/shared/music/model.ts`, `src/shared/music/mixer.ts`, `test/musicOutputRouting.test.ts`):
- `feedTargets` / `feedsReach`: sends and outputs are one graph.
- `setSend` and `setOutput` refuse loops through sends+outputs (e.g. bus sends to a return that outputs back into the bus); `readMusic` reports such a stored project as corrupt. Unknown fields untouched.
- `mixOrder` now orders an aux return after every track that sends into it (previously only outputs counted, so a return could render before its sender).

## Tests (real output)
`npm run typecheck`: clean.
`node --import ./test/ts-hooks.mjs --test test/musicOutputRouting.test.ts test/musicMixer.test.ts`: tests 15, pass 15, fail 0 (2 new).
Full npm test/build not run (not the last checkpoint). No native or in-app checks; no UI exposed.

## Follow-up
Queue `3423-DAW-CARRY-2b-native-routing-graph-and-render-parity.md` (native graph, render parity, insert updates, UI after pass).

## Deviations
Pre-existing uncommitted changes in `planning/app/checks/*.mjs` and one help PNG were left uncommitted.
