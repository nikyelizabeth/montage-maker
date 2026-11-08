Task: T42-20-ui-build-step-20 (plan task 20 = W2) · Result: done

Commit: ecdbcec UI: plan task 20: windowPlacement, detached placement, Arrange/Reset (W2)

Changes: new `src/shared/windowPlacement.ts` (+ `test/windowPlacement.test.ts`, 9 tests); `workspaceWindows.ts` placement wiring, `arrangeWindows`, `resetPositions`; IPC/preload; commands `window.arrange` / `window.resetPositions` in the Window menu; Preferences checkbox "Place detached windows automatically"; HANDOFF, CHECKLIST, command map updated.

Checks: typecheck clean; windowPlacement 9/9, commands 16/16, menuModel and workspace tests pass. No full `npm test`/build (not stage-end). No in-app checks.

Manual checks needed: pop-out placement with a maximized editor (single and multi-monitor), Arrange / Reset positions, the Preferences checkbox; mixed-DPI untested.
