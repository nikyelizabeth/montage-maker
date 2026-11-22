# TL-sequence-tabs — checkpoint 1 (audit + design)

Agent: claude
Result: partial (design only, no code changed)

## Audit
- Model shipped: `src/shared/oplayer/sequences.ts`, ops `sequence.*` in `oplayer/defs.ts` (~2980). No renderer tab/active-sequence symbols.
- ~390 renderer reads of `.arrangement` (88 files) + 6 in src/main (render.ts, jobs.ts, burnInExport.ts, projectPreviews.ts, interchange/ipc.ts). All assume the edited sequence is `project.arrangement`.
- Single edit entry: `edit()` in `src/renderer/src/store/project.ts` (~271), produceWithPatches; undo via applyPatches (~322-389). `settlePicks` (~161) writes `d.arrangement` outside recipes.

## Design (senior-engineer review, accepted): A'
- Saved project unchanged (MAIN at `arrangement`); no migration, protected projects unaffected.
- `activeSequence` is renderer-only state (optionally persisted as view state).
- `editView(project)`: presents the active sequence's arrangement as `arrangement` (identity when MAIN active); selector for React/preview returns the same memoised view.
- `edit()` runs on the view, then rewrites patch paths `['arrangement',…]` -> `['sequences', <lookup by id>, 'arrangement',…]` before recording/emitting, so undo/redo stay valid whichever sequence is active; undo switches active sequence to the step's.
- `sequence.remove` must guard/clear history for the removed id; `settlePicks` needs the same view treatment.
- Export: explicit `sequenceId` in the export request, resolved with `sequenceArrangement` at job creation, part of the cache key; main-process sites never use the editor view.
- Per-sequence selection/playhead/view in a map keyed by sequence id, cleared on remove.
- Rejected: (B) physical swap op (breaks MAIN identity/referrers), (C) 390-site refactor (later).
- Open: cycle detection for nested `sequenceRef` is TL-compound's job.

## Session 2 (claude)
Added `store/sequenceView.ts` + `test/sequenceView.test.ts` (3 pass). Store wiring deferred: `emit`, delta listeners, `mirror`, `markSaved`, `load` all treat `state.project` as the saved project, so a published view needs a separate canonical field and saver switch first (see STATE). No code changed this session. Agent: claude. Result: partial.

## Not done
Checkpoints 2-3 (implementation, harness, tests, commit). Task stays `Status: ready`; STATE has the next action.
