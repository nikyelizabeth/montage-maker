# Report

Task: T10-D2-spec-22b-framing-and-overlay-drags · Result: done

## Changes
- `src/shared/montage/framing.ts` (new, pure): framing math. It works on a "view" (0..1 of the source) that is saved as the clip's existing `crop`. Functions: `visibleRegion` (where a session starts: what the panel shows now), `panView` (stops at the picture's edges, follows h/v flips), `zoomView` (about a point; keeps the view's shape; limited by the source and `MIN_VIEW`), `shownRect` (where the view is drawn in the cell), `nudgeShare`, `widestView`/`zoomOf`, `viewCrop`.
- `src/renderer/src/components/Framing.tsx` (new): `useFraming` runs framing mode. It covers the picture with a layer showing the panel outline, dims the rest, and adds a bar (name "(this clip)", zoom, Reset framing / Done / Cancel) plus the Fit hint. Controls: drag pans, wheel or +/- zooms, arrows nudge (Shift ×10). Enter, Done, a click outside the panel or focus moving elsewhere in the app keeps the framing; Esc or Cancel takes it back. The whole session is one undo step. It ends if the crop changes elsewhere (Undo), the playhead moves or playback starts. It is cancelled if the media locks or goes missing.
- `src/renderer/src/store/project.ts`: `cancelStep(key)` takes back the newest step for a cancelled session or drag and leaves nothing in the history.
- `src/renderer/src/components/PreviewPanels.tsx`:
  - "Frame this clip (this clip)" on the card. It's disabled for black fillers and for locked/missing media, using the existing wording.
  - `onDoublePoint`: double-click enters framing.
  - "Reset position" on the card for overlays.
- `src/renderer/src/components/LayerHandles.tsx`:
  - Overlays now snap, with guides, to the target's edges and centres, safe areas and other overlays. Alt places them freely.
  - Moves stay inside the panel or frame; resizes stop at its edges.
  - Arrows nudge the selected overlay.
  - Esc during a drag uses `cancelStep`.
  - `onDoublePoint` fires only where no text or overlay covers the point.
- `src/renderer/src/components/PreviewPlayer.tsx`: passes `onDoublePoint` through.
- `src/renderer/src/store/layers.ts`: new `nudgeLayer` and `resetLayerPosition`; `addShape` uses `defaultLayerBox`.
- `src/shared/montage/layers.ts`: new `defaultLayerBox`.
- `src/shared/montage/textSnap.ts`: new `keepInside` and `limitSize`.
- `src/renderer/src/styles.css`: framing layer, outline, bar and hint.
- `src/shared/helpTopics.ts`: new framing point; overlay point extended.
- `test/framing.test.ts` (new), `test/store.test.ts` (2 new tests).
- `docs/HANDOFF.md`: §22b Completed entry, Verification log, Unresolved issues, Exact next step → §22c; the 6b Esc note updated.
- `docs/CHECKLIST.md`: §22 line notes 22a and 22b are done (still unticked until 22c).

## Commits
- `a367145` Phase D: D2 §22b framing mode and overlay drags in the preview (spec 22)

## Checks
- `npm run typecheck`: clean.
- `npm test`: 360/360 pass, `test/help.test.ts` 6/6.
- `npm run build`: OK.
- The preview/export agreement test runs a framed crop through the preview's path and through the export's (FFmpeg crop rounding, then `fitRect`). Both show the same source rectangle within 3 px under Fit, Fill and Adaptive.

## Agent findings
None consulted. The drawing paths of the preview and export are unchanged; framing only writes the existing `crop`. QA is suggested for when §22 closes with §22c.

## Deviations / open questions
- **Scope is "this clip" only.** There's no per-scene panel framing in the model (`PanelConfig.focusX/Y` apply to the whole montage), so there is no "every clip in this panel" option.
- **Fit mode** explains that there's nothing to pan and points to Fill in Panel settings. It doesn't offer a one-click switch, because that setting changes the panel across the whole montage. While zoomed under Fit, the bars keep the picture's shape.
- **Small fix outside the task:** Esc on a text drag no longer leaves an empty "Move text" undo step. It's the same code path as the overlay Esc (6b QA note).
- **Overlay Reset position** uses the kind's default box (file centred at 0.4 width, shape in the middle, preset over the whole target) and keeps the rotation.
- **Rotated overlays:** snapping and the stay-inside rule use the box before rotation, so a rotated overlay's corners can still reach past its panel.
- **Live writes:** the session is written to the project as it goes, so autosave can store an unfinished session. That's how other drags behave too.
- **Found and fixed during the in-app checks:**
  - Panning under Fit used the cell's height instead of the drawn picture's, so the picture lagged the pointer vertically. Fixed with `shownRect`.
  - A window losing focus ended the session. Now only focus moving within the app ends it.

## In-app checks
All on the test instance (`%TEMP%\mm-c\data`, project `d20-check`, checks `planning/app/checks/t10-*.js`):
- t10-01: double-click enters framing, pauses playback, the bar shows "(this clip)", the Fit hint appears, and a drag changes nothing. **Pass** — `planning/app/shots/t10-01-enter-fit.png`
- t10-02: wheel zooms 1.33× about the pointer with the 4:3 shape kept; a drag pans by exactly the pointer distance; Shift+arrow moves 10 px; a long drag stops at the edge; all one undo step. **Pass** — `planning/app/shots/t10-02-zoom-pan.png`
- t10-03: Reset framing removes the crop; Done keeps the session as one step "Frame clip (1 clip)". **Pass** — `planning/app/shots/t10-03-reset-done.png`
- t10-04: Esc restores the clip with no undo step left; the earlier step still undoes and redoes. **Pass** — `planning/app/shots/t10-04-esc.png`
- t10-05: the card's "Frame this clip" button, then + twice, zooms 1.21× about the centre; a click outside the panel keeps it; Undo takes it back. **Pass** — `planning/app/shots/t10-05-card-outside.png`
- t10-06: under Fill, framing starts from the panel-shaped cut, pans at once, stops at the side edges and can't move vertically. **Pass** — `planning/app/shots/t10-06-fill.png`
- t10-07: Esc under Fill leaves no step; Undo puts the montage back to Fit. **Pass** — `planning/app/shots/t10-07-fill-close.png`
- t10-08: on a whole-frame overlay, snap to the centre with the 50 % guides, Alt with no snap, a far drag stops at (0.7, 0.7), a nudge burst is one step, Esc during a drag adds no step. **Pass** — `planning/app/shots/t10-08-overlay-frame.png`
- t10-09: a panel overlay stays inside its panel; the card's Reset position works; a locked overlay neither drags nor moves and its Reset is disabled; everything is undone afterwards. **Pass** — `planning/app/shots/t10-09-overlay-panel.png`
- Not run:
  - The 1 s export comparison. The test photos are flat colours, so a pixel diff wouldn't show anything; parity rests on the unit test.
  - Library-locked framing. The test Library's locked areas never reach the renderer.

## Manual checks needed
- Framing a video, a mirrored or flipped panel, and a clip inside a transition, by eye. Check that the drag feel follows the pointer.
- With a protected Library item in the project:
  - "Frame this clip" is disabled with the locked message.
  - Locking the Library while framing cancels the session and shows the note.
- A short export of a framed clip (real photo, Fill and Fit) compared with the paused preview frame.
- Wheel zoom on a real mouse or touchpad: speed, and that the page doesn't scroll.
- How the framing bar and hint look at small preview sizes and in focus mode or full screen.
- That a rotated overlay can still poke past its panel (expected, per the deviation above).
