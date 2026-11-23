# POST-delivery

Agent: Claude
Result: partial (pure modules done; model field, UI, main-side manifest write moved to `planning/queue/2400a14b-POST-delivery-wiring.md`)

## Journey status
No journey changed; nothing user-visible ships yet (no UI, harness paused).

## Checkpoint 1: extend-not-rebuild plan
- Roles: `dmeRoles.ts` untouched; `planStems(mode:'dme')` is reused as is. `planDmeDelivery` only validates that every audible track lands in one stem and reports missing roles / default-only tracks.
- Manifest is a separate artefact (`<base> - DME manifest.json`), never part of `stemsKey`/recipe hash.
- Cue sheet is a new module; it reuses `csvCell` (markers formula guard) and does not import `cdMaster.ts`.

## Checkpoint 2 (done part)
- `src/shared/music/postCueSheet.ts`: cue model, `parsePostCueSheet` (caps, unique ids, unknown keys kept, blank rights stay blank), `postCueSheetCsv` (BOM, CRLF, timecode optional), `postCueSheetText`, `cueSheetFileName`.
- `src/shared/music/dmeDelivery.ts`: `planDmeDelivery`, `buildDmeManifest` (refuses missing/invalid results), `dmeManifestJson`.
- Tests: `test/postCueSheet.test.ts`, `test/dmeDelivery.test.ts`.

## Output
```
node --import ./test/ts-hooks.mjs --test test/postCueSheet.test.ts test/dmeDelivery.test.ts test/dmeRoles.test.ts
ℹ tests 13  ℹ pass 13  ℹ fail 0
npm run typecheck -> tsc --noEmit, no errors
```
Not run: qaUi (no UI changed), full npm test (not the last commit of the task), harness paused.

## Not done / follow-up
`planning/queue/2400a14b-POST-delivery-wiring.md`: model field + op, cue-sheet panel, DME delivery in the Export mix dialog, main-side manifest write (sealed for protected), registry commands, qaUi.

## Decisions
- Split the task: pure, security-relevant formats first so the wiring task is mechanical.
- Timecode column left empty unless an fps is supplied (no guessed frame rate).
