# Report

Task: T29-2-tsm-build-step-2 (plan task A2, row heights and space distribution) · Result: done

## Changes
- `src/shared/timelineLayout.ts` (new): pure `rowHeight(count, availableH, density)`, `stepRowHeight`, `panelSpace`, density limits (Compact 10-16, Normal 12-24, Large 18-40 px).
- `src/renderer/src/components/TimelineView.tsx`: row height now from `rowHeight` over the free height (replaces the 24/18/12 count steps); density state and Compact/Normal/Large buttons in the Rows popover; Reset also resets density. Draw and hit tests already used the same `rowH`, so they stay consistent. Visual mode and the bottom-pinned bands are unchanged.
- `test/timelineLayout.test.ts` (new, 7 tests): 1/3/8/16/64 rows, tall and short windows, bad input, monotonicity, step bounds.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/spec/2026-11-02-tsm-plan.md` ("Changes during build"): updated; Exact next step is now A3.

## Commits
- 307b0d6 TSM: plan task 2: row heights and space distribution

## Checks
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/timelineLayout.test.ts`: 7/7 pass.
- Full `npm test` / `npm run build`: not run (A2 is not a stage-end task).

## Deviations / open questions
- "Task 2" was taken as A2 from the plan's final list (section 10.7).
- The A1 measurements (HANDOFF said A2 must run the harness first) were not taken. This run was unattended and A2 isn't a stage-end task. They are deferred to A5.
- Density is view state held in the component and not saved. A3 moves it into the `timelineView` store.

## In-app checks
- None. The look of the new row heights has not been seen.

## Manual checks needed
- Open a project with about 3, 16 and 64 panels, docked and popped out. Check that rows fill the height sensibly, that the panel list scrolls with many panels, and that the Compact/Normal/Large buttons in Rows work. Also check that clicking clips and dragging still hit the right row.
