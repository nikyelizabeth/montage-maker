# Report

Task: T11-D2-spec-22c-layout-editing-mode · Result: done

## Changes
- `src/shared/montage/layoutEdit.ts` (new, pure): `dragPanel` (move/resize in output px; snap to frame edges/centre, other panels' edges, a twelfths grid; Alt = no snap; even pixels; inside the frame; min 32 px; no overlap, panels stop against each other), `editedLayout` (built-in → custom with `base`, pixels kept exactly), `baseOf`/`validBase`, `sameOrigin`, `withRect`.
- `src/shared/montage/model.ts`: custom `LayoutRef` gains optional `base?: LayoutRef` (for Reset). Older versions ignore it, so no migration is needed.
- `src/renderer/src/store/sceneLayout.ts` (new): `setSceneLayout` (sets `arrangement.edited`, like other hand edits), `applyLayoutToAll` (explicit action, one step), `resetSceneLayout`, `requestLayoutEdit` (lets the Layout section open the mode in the preview).
- `src/renderer/src/components/LayoutEdit.tsx` (new): the editing mode.
  - Every panel shows its rectangle; handles and the panel number appear only on the selected panel (numbers on all panels when there are 16 or fewer).
  - Snap guides show while dragging. Tab picks a panel; arrows nudge (one step per burst).
  - Each drag is one undo step. Esc during a drag takes it back. Esc, Enter or Done leaves and keeps the changes.
  - The toolbar notes "a change makes it custom for this scene", and offers "Apply to all 2×2 scenes (N more)", Reset layout and Done. It moves to the top while the selected panel is in the lower half.
- `PreviewPanels.tsx`: new "Edit layout here" button on the panel card. `LayoutPanel.tsx`: new "Edit in preview" button (fixed and automatic modes). `styles.css`: `.layout-*` rules.
- `Framing.tsx`: ends a drag on lost pointer capture (QA finding).
- `test/layoutEdit.test.ts` (new, 10 tests).
- `docs/HANDOFF.md`: §22c Completed entry, Verification log with QA summary, Unresolved issues, Exact next step → §23. `docs/CHECKLIST.md`: §22 ticked.
- `planning/app/checks/t11-*.js`: the in-app check scripts.

## Commits
- `b572ef6` Phase D: D2 §22c scene-layout editing mode in the preview (spec 22)

## Checks
- `npm run typecheck`: clean.
- `npm test`: 370/370 pass (10 new).
- `npm run build`: ok.

## Agent findings
`qa-engineer`, one review covering §22a, §22b and §22c (§22c first, then a follow-up message for the 22a/22b code it hadn't read): **no blockers**.
- Fixed:
  - A stored `base` is now validated: known shape, 1–64 panels, not nested. Reset refuses a base with fewer panels than the scene.
  - Lost pointer capture now ends a drag, both in layout editing and in framing.
- Recorded in HANDOFF "Unresolved issues", not fixed:
  - Export of an edited layout not compared with the preview.
  - With a gap set, a panel beside empty space still gets a half-gap inset.
  - Reset after changing the output's shape can look different.
  - Saving from the Designer drops `base`.
  - Ctrl+Z during a drag stops Esc from taking it back.
  - Framing a mirrored panel shapes the source clip's crop for the mirror's rectangle.
  - Replacing a clip silently drops its crop, in point and title (Undo restores them).
  - `LayerHandles` has no lost-capture handler.
  - Missing tests for the store steps and parts of 22a/22b.

## Deviations / open questions
- **Overlap is prevented.** Custom layouts never allowed overlap (`validateDesign` refuses it), so panels stop against each other. As a result, a panel in a full grid has to be shrunk before it can move; neighbours are not pushed.
- **Panels stay fully inside the frame.** This is stricter than "not fully outside".
- **Esc behaviour.** "Esc cancels the uncommitted change" is implemented as: Esc during a drag takes that drag back; Esc with no drag leaves the mode and keeps the changes. Every drag commits as its own undo step.
- **Edits mark the timeline as edited by hand**, as other hand edits do, so later Layout-section choices don't regenerate over them.
- **Panel count stays fixed.** The mode doesn't add or remove panels, and mirrors and links are unchanged.
- **The Layout section edits the scene at the playhead.** If the preview isn't shown, "Edit in preview" does nothing.

## In-app checks
Built dev app, isolated data in `%TEMP%\mm-c\data`, project `d20-check`.
- t11-00 setup (also resets an earlier run's edit through Reset layout): pass. `planning/app/shots/t11-00-setup.png`
- t11-01 open from the card, select, corner resize → custom from 2×2 with one "Resize panel" step: pass. `planning/app/shots/t11-01-open-resize.png`
- t11-02 move with snap guides, no overlap: pass. `planning/app/shots/t11-02-move-snap.png`
- t11-03 Esc mid-drag (no step), nudge burst (+14 px, one step), Undo chain: pass. `planning/app/shots/t11-03-esc-nudge-undo.png`
  - First run failed: fast nudges used stale data and moved +10 instead of +14. Fixed, then passed.
- t11-04 Apply to all 2×2 scenes (4 scenes, one step), Undo, toolbar moves to the top: pass. `planning/app/shots/t11-04-apply-all-follow.png`
  - First run showed the toolbar covering the lower panels. Fixed, then passed.
- t11-05 "Edit in preview" from the Layout section; panel texts follow the narrowed panel, frame texts stay: pass. `planning/app/shots/t11-05-section-texts.png`
- t11-06 64-panel scene (fixed 8×8, rebuilt): 64 boxes, handles only on the picked panel, shrink and Alt-move, 0 overlaps: pass. `planning/app/shots/t11-06-64-panels.png`
- t11-07 Esc leaves, nothing left in the page, edit kept, canvas pixels identical with the mode on and off: pass. `planning/app/shots/t11-07-leave-canvas.png`

## Manual checks needed
- Export an edited layout (gap 0 and gap above 0) and compare a frame with the preview.
- Real mouse feel and snap distance at small preview sizes.
- A title card refusing the mode.
- Editing while a scene transition is on screen.
- Save, reopen, then Reset an edited project.
- Keys while focus is in the inspector.
- From the QA list for 22a/22b: a locked Library item dragged onto a panel, media locking during framing, a rotated phone video framed and exported, a mirrored panel framed.
