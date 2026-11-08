# DAW-D12 report (drum rack step editor: probability and ratchets)

Agent: claude (Haiku 5.5)
Result: partial
Lane: A (montage-maker-dev, develop)

## What was done
- Checkpoint 1: pure drum pattern model and deterministic event generation in `src/shared/music/drumPattern.ts`.
  - Steps carry on/off, velocity 1..127, probability 0..100 (integer percent), ratchet 1..4.
  - `drumPatternEvents(pattern, {seed, cycle})` is the single source of playback timing for this feature. Probability uses a hash-seeded draw (FNV-1a + mulberry32), so the same seed and cycle always give the same events.
  - Ratchets split a step into equal hits; each gate is half a sub-hit.
  - `validateDrumPattern` refuses bad values with plain messages and keeps unknown fields.
- Tests: `test/drumPattern.test.ts` (7 cases: grid placement, ratchets, bounds, probability reproducibility and exact 0/100, cycle offset, validation).

## Not done (split into follow-up)
- Storage in the music section, editor UI, MIDI clip / arrangement conversion, native playback check, in-app harness, help page, HANDOFF/CHECKLIST update, full `npm test` and build.
- Follow-up queue file: `planning/queue/3440b-DAW-D12b-drum-step-editor-and-midi-conversion.md` (checkpoints 1-5 with done-when tests and manager decisions).

## Checks (actual output)
- `node --import ./test/ts-hooks.mjs --test test/drumPattern.test.ts`: tests 7, pass 7, fail 0.
- `npm run typecheck`: `tsc --noEmit` completed with no errors.
- Full `npm test` and `npm run build` not run: CURRENT-RULES section 3 requires them only before the last commit of a task.

## In-app evidence
None. No UI changed in this checkpoint.

## Tree state
Working tree was dirty on entry (planning/* runner files, planning/app/checks/*, planning/reports/QA-* and GATE-*, deleted queue files 3431b/3431c, untracked Testing/). These were not committed. Only the files listed in the commit were staged.

## Deviations
- The queue file for the D12 follow-up is numbered `3440b` because the traceability file lists `3440-DAW-D12-...` while `3440-MX-4-project-pan-law.md` already occupies that number. Not renamed.
