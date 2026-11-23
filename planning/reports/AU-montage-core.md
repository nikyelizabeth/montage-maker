# AU-montage-core — pure Auto Montage core

Agent: Claude
Result: done (core). UI = AU-montage-UI; wiring of analysis signals into `Shot` features is the UI/host task.

## What
`src/shared/montage/autoMontage.ts` (new, pure; no Electron/React/fs):
- `scoreShot`: explainable 0..1 score from whichever signals exist (sharpness, exposure, shake, subjects, audio events, motion); tag bias (more/less of X).
- `planAutoMontage`: drops excluded + protected + duplicate-group shots, kept shots first, fixed-seed (`rng`) tie-break, cut slots from the existing `beatGrid` (cutToBeat) with section-energy driven step, even-cut fallback without beats; best-moment source in-point; returns `edl` (why per cut) + ordinary ops batches (`scene.add` + `clip.add`, chunked with `montagePlan.chunk`) so the result is a normal editable timeline and undo is the ops registry's.
- `applyMontageOp`: regenerate / keep / exclude / moreOf / lessOf / setTarget as immutable state transitions.
- `parseMontageState`: tolerant reader (old projects → null, unknown fields ignored).

## Decisions
- Reused `beatGrid` and `chunk` unchanged; cutToBeat.ts and montagePlan.ts not edited. No second beat engine, no cache, no src/main hook (callers supply beats/features from the existing analysis cache).
- `clip.add` has no source in-point, so `EdlEntry.sourceStart` is advisory until the UI task adds it.
- Protected assets: caller passes ids, refused outright (reason `protected`).
- Not added to exposed-commands.json; no project-format field written yet (state is persisted by the UI task; `requires-features` stamp belongs there).

## Tests
- `node --import ./test/ts-hooks.mjs --test test/autoMontage.test.ts`: tests 8, pass 8, fail 0.
- `npm run typecheck`: clean (no errors).
- `npm run docs:map`: regenerated docs/MAP.md (check was stale before regeneration).
- Full `npm test`/build not run (not the last stage feature; no UI/commands changed).

## Follow-ups
- AU-montage-UI: panel, persist `MontageState`, feed `Shot[]`/beats from the analysis cache, add source in-point op.
