Task: T29-6-tsm-build-step-6 (plan task 6 = B1, pure group layout) · Result: done

Changes:
- `src/shared/timelineLayout.ts`: `layoutGroups(inputs, viewH, top)` (Panels/Music/Text/Backgrounds/Overlays stack: header, collapsed summary, content, `slack`), `groupAt(layout, y)` hit test, `GroupId`/`GROUP_ORDER`; `fillRowHeight` + `FILL_MAX` (planner note: rows grow into free space up to compact 24 / normal 40 / large 64).
- `src/renderer/src/components/TimelineView.tsx`: row height now uses `fillRowHeight` (was `rowHeight`); no other drawing change.
- `test/timelineLayout.test.ts`: 8 new tests (fill, all 32 collapse combinations, empty/64/NaN, draw-vs-hit consistency, legacy header-less sums).
- `docs/HANDOFF.md` (verification log), `docs/CHECKLIST.md`, `docs/spec/2026-11-02-tsm-plan.md` ("Changes during build").

Commits: 18d32cf TSM: plan task 6: pure group layout and rows fill free vertical space

Checks: `npm run typecheck` clean; `test/timelineLayout.test.ts` 15/15 pass. Full `npm test`/build not run (not a stage-end task).

Deviations / open questions:
- Group collapse booleans and the Rows "Expand all / Collapse all" commands from the plan's B1 text were not added: nothing draws headers until B2, so they would do nothing. They move to B2.
- Stack-level fill beyond panel rows (distributing `slack` to other groups) is left to B2-B5; B1 only fixes the panel rows growing (planner note).
- `layoutGroups` is not yet wired into draw/hit tests.

In-app checks: none (not a stage-end task; no screenshots). The effect of the filled rows at 1400x800 is not verified by eye.

Manual checks needed: pop out the Timeline at about 1400x800 with 16 panels and confirm the rows now fill the window height (up to 40 px each) with no large blank area above Music.
