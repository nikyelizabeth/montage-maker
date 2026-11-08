# DAW-D6 report: quantize, humanize, swing and groove

Agent: Claude (Haiku 5.5)
Result: partial (checkpoint 1 done; remainder split to planning/queue/3430b-DAW-D6b-quantize-humanize-swing-ui.md)

## What
- New pure module `src/shared/music/noteTransforms.ts` (depends only on `midi.ts`, `model.ts`, `timebase.ts`):
  - `seededRandom` (mulberry32, integer seed) so humanize repeats exactly for a seed.
  - `quantizeNotes` (grid 1/4..1/32, strength 0-100%), `humanizeNotes` (timing up to 240 ticks, velocity +/-127, draws per note in clip order), `swingNotes` (odd grid cells move by up to grid/3), `grooveNotes` (four integer per-mille templates).
  - `transformNotes` is the preview (returns new objects; input never mutated; optional selection).
  - `transformMidiCommand` returns one `batch` command (one undo step) and refuses empty, duplicate or unknown selections and invalid clip data.
- Durations are never changed; ticks are always integers >= 0.
- Controllers (`clip.events`) are NOT transformed in this checkpoint (decision deferred to D6b, step 2).

## Tests
- `node --import ./test/ts-hooks.mjs --test test/noteTransforms.test.ts`: 7 pass, 0 fail.
- `npm run typecheck`: clean (after fixing two test typing errors in this checkpoint).
- `npm run docs:map`: regenerated (1074 files), small diff in docs/MAP.md.

## Not done (see queue 3430b)
- No UI: nothing is exposed; the engine is not reachable from the piano roll yet, so no user-visible feature and no help page yet.
- Preview/apply/cancel UI, undo verified in-app, controller decision, harness check, help + screenshots, full `npm test` and `npm run build` (run at the final checkpoint of D6b).
- DAW-D6 is not marked complete in the feature matrix.
