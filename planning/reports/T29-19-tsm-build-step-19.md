Task: T29-19-tsm-build-step-19 (plan task 19 = D2, Storyboard outline UI) · Result: done

Changes:
- `src/shared/storyboardOutline.ts`: row geometry constants, `sectionKey`/`panelKey`, `outlineSceneHeight` (variable row height from the open keys).
- `src/shared/timelineView.ts`: view state `sbMode` ('tiles' | 'outline', default tiles) and `sbOpen` (open keys, capped like `expanded`), parsed/compared strictly (so `uiSync.parseSet` covers them).
- `src/renderer/src/components/StoryboardOutline.tsx` (new): virtualised vertical list; scene header (arrow, lazy thumbnail, name, number, duration, start, layout, summary); click = existing `onPick`; open scene shows Music reference and Panels / Text / Backgrounds / Overlays sections; panels show clip counts and an empty marker; a panel opens a clip strip (click = existing `onPickClip`).
- `src/renderer/src/components/Storyboard.tsx`: Tiles | Outline switch, outline shown instead of strip/overview/clips browser; open state via the timelineView store.
- `src/renderer/src/components/TimelineView.tsx`: builds the outline (`buildOutline`) and passes it.
- `src/renderer/src/styles.css`: outline styles (theme variables, dark theme kept), `[hidden]` fix for `.sb`/`.sb-nav`.
- Tests: `test/storyboardOutline.test.ts` (+1), `test/timelineView.test.ts` (+1, one expectation updated).
- Docs: HANDOFF (Completed, Verification log), CHECKLIST, plan "Changes during build".

Commits: 7a07499 TSM: plan task 19: Storyboard outline UI (D2)

Checks: `npm run typecheck` clean. `storyboardOutline.test.ts` 6/6, `timelineView.test.ts` 10/10. Full `npm test` / build not run (not a stage-end task).

Deviations / open questions:
- Collapse state is `sbMode`/`sbOpen` inside the existing timelineView state rather than separate "Storyboard keys" (same store, works in the detached window).
- Text/Backgrounds/Overlays sections show counts and a note only: the D1 model has counts, not items.
- No keyboard navigation inside the outline.
- The outline is built whenever the storyboard is open (linear cost) so the switch can be shown.

In-app checks: none (not a stage end, per TASK.md); the outline has not been seen by eye and nothing visual is claimed.

Manual checks needed: open the Storyboard, switch to Outline: expand a scene and its Panels, click a scene (selects, playhead moves), click a clip thumbnail (reveals on timeline), check docked and detached windows share the mode and open state, and the dark theme look. D5 covers the 200-scene performance check.
