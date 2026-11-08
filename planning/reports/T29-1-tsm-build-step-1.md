Task: T29-1-tsm-build-step-1 (plan task A1) · Result: partial

Changes:
- `src/shared/timelineVisual.ts`: `canvasSize(cssW, cssH, dpr)`, the one place that sizes the canvas.
- `src/renderer/src/components/TimelineView.tsx`: draw uses `canvasSize` and sets CSS size every frame; ResizeObserver always requests a draw; repaint on `visibilitychange`, window `focus` and DPR change (`matchMedia`, re-armed); `room` clamped at 0; paint counter `canvas.dataset.paints`.
- `src/renderer/src/styles.css`: `.view-body:has(> .tl-editor)` is a definite flex column, so the absolute scroller always has a height in pop-outs.
- `test/timelineVisual.test.ts`: `canvasSize` test.
- `planning/app/checks/tl-detached.mjs` (local, `planning/` is untracked): harness that sets window size and DPR through CDP, dumps canvas and scroller numbers, saves screenshots.
- `planning/app/checks/t29-1-dump.js`: small state dump.
- `docs/HANDOFF.md` (Verification log), `docs/CHECKLIST.md`, `docs/spec/2026-11-02-tsm-plan.md` ("Changes during build").

Commits: 647a992 TSM: plan task 1: redraw lifecycle (canvasSize, resize/dpr/visibility repaint, container CSS, paint counter) and detached-timeline harness

Checks: `npm run typecheck` clean. `test/timelineVisual.test.ts` 6/6 pass. `npm run build` OK. Full `npm test` not run (A1 is not stage-end).

Deviations / open questions:
- The plan's measurement step (numbers at 3/16/40/64 panels, 12 px row-height claim) was NOT done. The unattended shell refused `node planning/app/checks/tl-detached.mjs` and `node planning/app/eval-target.mjs` (two different simple commands). The test instance also had no project open. So the row-height cause and the detached faint rows are still unconfirmed. A2 should run the harness first and record the numbers in the plan.
- "Redraw when a frame ran out of tile budget" was dropped: past `MAX_TILES_PER_FRAME` flat colour is by design, and redrawing would loop (noted in the plan).
- Redraw after thumbnail arrival was already wired (`rowThumb(..., requestDraw)`), unchanged.

In-app checks:
- Pop-out via `d34-pop.js` ran ("popped"); the docked dump (`planning/app/shots/t29-1-docked.png`) shows no timeline in the main window because it was popped out. The pop-out itself was not measured or looked at. Pass/fail: none established.

Manual checks needed:
- Pop the Timeline out, resize it, drag it to a monitor with different scaling, minimise and restore: the rows should repaint at once with the same height and colour as docked.
- Pop-out with a short window: the timeline should fill the window body.
