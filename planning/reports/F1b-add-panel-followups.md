Task: F1b-add-panel-followups · Result: done

Changes:
- `src/shared/montage/sceneAddPanel.ts`: `addScenePanel(..., keepCurrent)` re-adopts the recipe hash after the per-scene add; `sceneAddPanelBatch` sets `keepCurrent` only when the arrangement was up to date before (an already stale one stays stale, so the banner stays honest).
- `src/shared/oplayer/defs.ts`: `scene.addPanel` takes optional `keepCurrent` (bool).
- `src/renderer/src/store/panelStructure.ts`: pop-out path passes the same flag.
- `src/renderer/src/components/PreviewPlayer.tsx`: T+, "+ Add panel", "Draw panel" moved from the wrapped transport row to a tools row above the picture; picture height measurement subtracts that row.
- `test/previewAddPanel.test.ts`: batch-shape expectation updated; new test (no stale flag after add; stale stays stale). 11 tests.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`: F1b recorded, F1 unresolved issue (1) marked fixed.

Commits: cd6d35a Preview: add panel without rebuild warning; buttons in view

Checks: typecheck clean. previewAddPanel 11/11. `npm run build` ok. Full suite: first run exited 1 and its output was truncated (failing test not visible); a re-run with the dot reporter showed no failures. Cause of the first exit 1 not identified (possibly the hardware/GPU-dependent spike tests).

Deviations / open questions:
- The Layout step "+ Add panel" with a scene already goes through the same path, so it is fixed too. The plain `panel.add` (Timeline menu "Add panel", no scene) on an edited arrangement still shows the Rebuild banner on purpose: the other scenes really lack the new panel. Say if you want that hidden too.
- Rebuild still discards the scene-only panel; its confirm already says "Discard hand edits" (Undo restores). Not reworded.

In-app checks (start.ps1 -Fresh, test project f1; had to reload the window so the Recent list showed it):
- Add panel then Draw panel in Preview: 4 -> 5 -> 6 panels, no "Library or settings changed" text, Timeline shows "EDITED BY HAND": pass — planning/app/shots/f1b-03-visible.png
- "+ Add panel" and "Draw panel" fully inside the visible Preview card at the default window size (top row, y 137-169): pass — same shot. Transport row's bottom edge is ~3px past the card's scroll edge in that shot (zoom row), unchanged by this task.

Manual checks needed: eyeball the tools row on a narrow window and in focus/full-screen mode (the row is hidden from the height calculation there).
