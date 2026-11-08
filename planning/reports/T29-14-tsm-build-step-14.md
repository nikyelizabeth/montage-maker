# Report

Task: T29-14-tsm-build-step-14 · Result: done (in part: add/remove only; see Deviations)

## Changes
- `src/shared/montage/panelStructure.ts` (new): `PANEL_HOLDERS` registry (the C4a audit), remap helpers, `addPanel`, `removePanel`, `planRemove`, `describeRemove`, `addRefusal`, `removeRefusal`.
- `src/shared/oplayer/defs.ts`: ops `panel.add` (safe) and `panel.remove` (review).
- `test/panelStructure.test.ts` (new, 8 tests).
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/spec/2026-11-02-tsm-plan.md` ("Changes during build": audit, decisions).

## Commits
- bb2ed85 TSM: plan task 14: panel operations (holder registry, add/remove remap, panel.add/panel.remove)

## Checks
- `npm run typecheck`: clean.
- `panelStructure.test.ts` 8/8, `oplayer.test.ts` 9/9, `panelName.test.ts` 3/3 pass.
- Full `npm test` / `npm run build`: not run (not the last task of a stage).

## Agent findings
None consulted (not requested).

## Deviations / open questions
- Task 14 = plan section 5's C4, which section 10 splits into C4a (audit, registry, remap tests) and C4b (`panel.add/restore/remove`). Built: audit, registry, add, remove. **Not built:** `panel.restore` (scene-local) and `panel.move` (plan 10.3 puts move in C6); no UI (C5).
- Decisions, all recorded in the plan: inserted scenes untouched; scene panel ids stay on remove (ids and indexes may then differ, so the later `panel.restore` must choose an unused id); add leaves flags alone (unedited arrangement regenerates as for any count change, edited one keeps scenes without a rectangle for the new panel); remove does not set `edited`, sets `fixed` on affected scenes; both refuse while automatic layouts are on; `panel.remove` is always `review` risk because `risk()` only sees arguments.
- View-state holders (`hiddenRows`, `UiState.panel`) are covered by exported helpers but not yet wired to the ops (C5, when the UI exists).

## In-app checks
None (no UI in this task).

## Manual checks needed
None yet; the UI in C5 will need them.
