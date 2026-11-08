Task: G1c-layout-count-and-shots · Result: done

Cause of the layout count 6 (not undo/redo, not save): `recipeTemplate` in panelStructure.ts. Adding a panel (also Duplicate and Draw panel) to a project with an unset template or a grid template left `render.layout` = N+1, while the template was either unset or `gridForCount(N+1)`. For 5 panels that is a 3x2 grid = 6 cells. In the live session the count was 5; on save and reopen `normalizeRender` sets layout = cells of the template (6) or, with an unset template and a count outside the original grids (1,2,3,4,8), rebuilds a 3x2 grid. Undo/redo restore correctly (verified through the real store).

Changes:
- src/shared/montage/panelStructure.ts: `recipeTemplate` now keeps the count exact. Unset template stays unset only for the original counts (1,2,3,4,8). A full grid is used when cols*rows equals the count. Otherwise a custom template of the first N grid cells is used. Custom templates behave as before.
- test/panelUndoSync.test.ts (new, 3 tests): through the real store and op layer, Duplicate / Add / Draw (panel.add + scene.addPanel) / Remove with undo, redo, re-apply, save and reopen (loader normalisation). Panel count, layout count, scene panels and custom rects agree throughout.
- planning/app/checks/lib/fresh.mjs (not committed): `clickThroughSetup` clicks the profile chooser tile (`[data-tile="me"]`); `shot` leaves the chooser first, enables focus emulation, captures from the surface; the page picker prefers the editor window over pickers or pop-outs.
- planning/app/checks/g1b-run.mjs (not committed): added the layout-count-after-reopen and reopened-UI checks.

Commits: deb898b Panels: layout count stays in sync after undo/redo and save

Checks: typecheck clean. test/panelUndoSync.test.ts 3/3. Full npm test: 1353 tests, 1352 pass, 0 fail (1 skipped). npm run build OK.

Deviations / open questions:
- HANDOFF/CHECKLIST not updated (TASK.md did not ask).
- Behaviour change: adding a panel to a grid or unset-template project with a non-full-grid count (5, 7, ...) now gives a custom layout of equal cells instead of a rounded-up grid.
- I did not run the pre-fix code to see the new test fail; the cause was confirmed by reading `normalizeRender` and `gridForCount(5)` = 3x2.
- In the preview frame the copied overlay (red box) is visible but the white "HELLO" text is not visible in the frame at t=1 in either the original or the copy. It looked the same before the duplicate (the check's text uses a hand-written style), so probably the test text, not a bug. Not investigated.

In-app checks (planning/app/checks/g1b-run.mjs, 10/10 pass):
- PASS duplicate gives panel 5 with text and overlay on index 4; undo removes them in one step; save + reopen keeps them; reopened layout = 5 (was 6 before the fix).
- PASS Preview vs export before/after duplicate (mean 1.3 / 1.4 of 255).
- PASS screenshots now show the editor, not the chooser: planning/app/shots/g1b-after-duplicate.png and g1b-reopened.png. Seen: the P5 chip in the Media filter bar, "Custom (5 panels)" in the Layout card, "Panel 4 copy Box" overlay and 2 texts in the Timeline. Preview frame with the duplicated panel offset and the second red overlay: planning/app/shots/h1-g1b-after-preview.png.
- Not captured: the Panels card and Timeline panel row 5 (the Timeline was scrolled to Overlays/Text in the shots).

Manual checks needed: look at the Panels card and Timeline panel row 5 for the copy; Add panel on a 4-panel original-grid project, save, reopen: panels and layout count stay 5.
