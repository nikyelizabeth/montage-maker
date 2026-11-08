# Report

Task: F1-preview-add-draw-panel · Result: done

## Changes
- `src/shared/montage/layoutEdit.ts`: `drawnRect` (drag rectangle -> panel cell: snap to frame/centre/other panels/twelfths grid, even px, clamp, MIN_PANEL, either corner order, guides) and `autoPanelRect` (largest free block, else half of the biggest panel). Reuses the 22c snapping targets.
- `src/shared/montage/sceneAddPanel.ts` (new): `previewAddRefusal`, `sceneAddPanelBatch`, `addScenePanel` (custom layout via `editedLayout`, so base/Reset still work; empty panel; arrangement marked edited).
- `src/shared/oplayer/defs.ts`: new op `scene.addPanel` (id + optional x,y,w,h fractions). Generated scenes: batch `panel.add` + `scene.addPanel` (one undo step); inserted scenes: only `scene.addPanel`.
- `src/renderer/src/store/panelStructure.ts`: `addPanelToScene` (ops path; pop-out windows use `store.edit`).
- `AddPanelButton.tsx`: optional `scene` / `compact` / `onAdded` props (scoped to the scene at the playhead).
- `LayerHandles.tsx`: `panelDraw` mode (drag, live outline, size readout, Alt = no snap, Esc takes the drag back / leaves the mode, click draws nothing).
- `PreviewPlayer.tsx`: "+ Add panel" and "Draw panel" buttons in the toolbar, mode state, Esc, mode ends if the scene can no longer take a panel; pauses playback on entry.
- `PreviewPanels.tsx`: Add panel / Draw panel in the panel card; the new panel is selected and its card opens (`openNew`); result note.
- `styles.css`: draw-band readout. `docs/HANDOFF.md`, `docs/CHECKLIST.md`: updated.
- `test/previewAddPanel.test.ts` (new, 10 tests).

## Commits
- d658d9f Preview: add panel and draw a panel

## Checks
- `npm run typecheck`: clean.
- `test/previewAddPanel.test.ts`: 10/10. Full `npm test`: 1208 tests, 1207 pass, 0 fail. `npm run build`: ok.
- Tests cover: rectangle -> cell maths (exact, reversed/flipped drag, clamp, min size, snapping, Alt), auto placement, op batch shape and validation, 2x2 -> 5 panels with other scene unchanged, exact drawn rectangle, undo via inverse patches, refusals (auto layouts, 64 cap).

## Deviations / open questions
- Existing `panel.add` gave other scenes no cell for the new panel, so the Preview adds the panel to the scene at the playhead with a new op `scene.addPanel` (needed for "5 panels in that scene"). It is also visible to the assistant's op list.
- After adding, the Timeline shows "Library or settings changed · Rebuild…" (recipe has 5 panels, other scenes 4; same as the existing Add panel). Rebuild would drop the scene-only panel.
- A drawn panel may overlap existing panels (drawn on top); needed because a full 2x2 scene has no free space. The layout editor still prevents overlap when moving panels.
- Letterboxed mapping is the picture box fraction in `LayerHandles` (not a pure function), so it is checked in-app (focus mode), not in a unit test.
- The test project had a single scene, so "other scenes unchanged" is covered by the unit test, not in-app.
- Test setup note: Bash strips backslashes from unquoted Windows paths; quote the project path for `start.ps1` (`'C:\...'`).

## In-app checks (isolated instance, fresh data, 8-photo 2x2 project)
- Add panel from the Preview toolbar on the 2x2 scene: PASS (4 -> 5 panels, custom layout with base, card for "Panel 5: empty" opens) `planning/app/shots/f1-02-add.png`
- Undo (Ctrl+Z) in one step: PASS (back to 4 panels, auto-grid, edited false) `planning/app/shots/f1-03-undo.png`
- Draw panel, drag held (outline + "640 × 300" readout): PASS `planning/app/shots/f1-04-draw-hold.png`
- Release: PASS (5th panel exactly 384,240,640×300, card open, mode ends; Timeline "Panels (5)") `planning/app/shots/f1-05-draw-release.png`
- Storyboard: PASS (Outline: "Custom · 5 panels, 8 clips, 1 empty panel") `planning/app/shots/f1-07-outline.png`
- Draw in focus mode: PASS (outline + readout) `planning/app/shots/f1-08-focus-draw.png`
- Esc during a drag (no panel added, mode stays), Esc again leaves, focus left: PASS `planning/app/shots/f1-09-esc.png`

## Manual checks needed
- Real mouse feel of drawing (snap distance, readout position) and the Add panel / Draw panel placement in the toolbar at narrow window widths.
- Drawing on a scene of a multi-scene project and in an inserted scene; drag-and-drop of media into the new panel's card.
- Full-screen (OS) mode drawing.
