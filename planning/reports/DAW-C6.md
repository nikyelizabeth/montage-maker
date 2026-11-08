Task: DAW-C6 · Result: partial

Changes:
- `src/shared/music/model.ts`: new typed commands `splitClip` (cut strictly inside a clip; left keeps id, right gets `newId` with `sourceStart` advanced; fade-in stays on the left part, fade-out on the right), `slipClip` (changes `sourceStart` only; start and length unchanged), `duplicateClip` (copy to new id/start, same or other audio track), `setClipGain` (gain as data), `setClipFades` (refused when fades exceed the clip), `batch` (several commands applied in order as one step; any refusal refuses all; nesting refused). Undo labels added to `commandLabel`. Drag (`moveClip`) and trim (`trimClip`) already existed and were not changed. All ops are pure: the input value is never mutated.
- `test/musicClipEdit.test.ts` (new, 8 tests): split boundaries, split refusals, fades on split, slip, duplicate, gain/fade ranges, input-unchanged (exact undo), batch atomicity.

Commits:
- `522eeec` 1.6.6 DAW audio: DAW-C6 (partial) clip edit ops on the music model ...

Checks:
- `npm run typecheck`: pass (no output errors).
- `test/musicClipEdit.test.ts`: 8 pass, 0 fail.
- `test/musicModel.test.ts`: 15 pass, 0 fail (existing command/validation tests still green after the union change).
- Full `npm test` and `npm run build`: not run. The task is partial and not the last commit of the stage, so CLAUDE.md's rule does not require them yet.

Agent findings: none consulted.

Deviations / open questions:
- NOT DONE: `reverse`, `consolidate` and `bounce` (derived audio). These need the DAW-B8 offline render path and protected storage (DAW-C9 rule), which is a separate piece of work. Not started.
- NOT DONE: Music Studio UI for split/slip/duplicate/gain/fades. No UI calls the new commands yet, so the in-app check (split and drag one clip, undo restores it, 1280x720 screenshot) was NOT run. Drag already exists as `moveClip` in the model; its UI wiring was not checked here.
- Interpretation: "slip keeps the source offset" was read as: slip moves `sourceStart` and keeps the timeline start and length. If the planner meant something else, change `slipClip`.
- Grouping and ripple were out of scope and not touched.
- HANDOFF/CHECKLIST not updated, because the DAW-C6 step is not complete.
- Pre-existing uncommitted changes (`src/renderer/src/styles.css`, `.vscode/`) were left alone and not committed.

In-app checks: none run (see above; no split UI exists yet).

Manual checks needed:
- Once the UI exists: split and drag one clip in Music Studio, confirm undo restores it, screenshot at 1280x720.
- Decide whether `reverse`, `consolidate` and `bounce` go into DAW-C6 or a follow-up task (they are required by the acceptance text).
