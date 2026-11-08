Task: T29-7-tsm-build-step-7 (plan task 7 = B2, Panels group) · Result: done (code and unit tests; not checked in the app)

Changes:
- `src/shared/timelineLayout.ts`: `mergeSpans` (pure union of time spans).
- `src/shared/timelineView.ts`: `collapsedGroups` (closed GroupId list, strictly parsed, in `sameTimelineView`), so `parseSet` and the detached window share it.
- `src/renderer/src/components/TimelineView.tsx`: 16 px "Panels (N)" header under the backgrounds band (`headerH` = row top grew by 16); click toggles fold; folded = no rows (`rowList`), 10 px summary strip of merged clip spans, click seeks; hit tests, labels and scene-collapse headers follow; hover tips. `bgOpen` and the pinned bands are unchanged (plan 10.5).
- `test/timelineLayout.test.ts` (+2), `test/timelineView.test.ts` (+1, one expectation updated).
- Docs: HANDOFF (Completed), CHECKLIST (B2), plan "Changes during build".

Commits: 6eb6500 TSM: plan task 7: Panels group header, fold and summary strip (B2)

Checks: `npm run typecheck` clean. `timelineLayout` + `timelineView` tests 25/25. Full `npm test` and build not run (task 7 is not a stage-end task).

Agent findings: none consulted.

Deviations / open questions:
- Task 7 is B2, a mid-stage task. The Panels header is sticky (fixed under the backgrounds band), not scrolled with the rows.
- The stack is not yet driven by `layoutGroups` (bands stay pinned until B3-B5).
- Folding leaves blank space between the summary strip and the Music band. B7 should handle it.
- The planner's fill-space note was handled in task 6 (`fillRowHeight`). It was not re-checked here.

In-app checks: none (not a stage-end task; no screenshots taken, nothing about the look is claimed).

Manual checks needed: open Timeline (docked and detached). Click "Panels (N)" to fold and unfold. Check that the summary strip shows spans and a click on it moves the playhead. Check that the fold state is shared between the docked and detached windows. Check the row-height grip still sits at the top of the rows, and that selection, marquee and drag still work with the header's 16 px offset.
