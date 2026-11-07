## STATE (updated 2026-11-07 by Claude)
Last commit: see git log ("UX-video-efficiency-b cp3")
Done: cp1; cp2; cp3 harness (planning/app/checks/ux-efficiency.mjs passes 8/8 via hw.ps1 after npm run build; shots planning/app/shots/ux-eff-*.png: toolbars 1280/1440, overflow, selection, Tools popover). Not done in cp3: SplitButton gallery entry (planning/app/checks/ui-gallery.mjs is deleted in the runner's dirty tree; add the entry when it is restored).
cp4 part 1: built-in presets Trim, Effects and colour, Review added to src/shared/workspacePreset.ts (Edit = existing Editing, Audio = existing Audio mixing; saved layouts already exist via WorkspacePresetDialog; sections = inspector open/most-used-first). test/workspacePreset.test.ts 11/11, typecheck ok.
cp4 part 2: folded-panel rails now show an arrow icon (AdvancedView.tsx, styles.css), help line in docs/help/timeline/README.md; typecheck ok. Harness shots of presets NOT yet done.
cp4 DONE: ux-efficiency.mjs extended (View > Workspace presets > Trim / Effects and colour / Review at 1280x800, 1440x900, 3440x1440), 17/17 via hw.ps1; shots planning/app/shots/ux-eff-preset-*.png. The script file had been deleted in the runner's dirty tree; recreated from HEAD plus the preset block.
cp5 part 1 (Claude 2026-11-07): pure `slipClip` in src/shared/montage/edit.ts + test (test/edit.test.ts 9/9, typecheck ok). Already existing: edge trim, scene roll, rename (context menu/dblclick), media drop menu. NOT yet wired: slip drag in TimelineView (Alt+drag on a clip body → slipClip via store.edit, one undo step); drag transitions/effects from a palette onto clips (applyToRefs with ClipFields.filter/transition); undo tests of those.
cp5 part 2a (Claude 2026-11-07): Alt+drag slip wired (TimelineView 'slip' drag, clipEdits.slipDrag, coalesced one undo step, help line); typecheck ok; no harness/undo test yet.
cp5 part 2b (Claude 2026-11-07): undo tests added (test/clipGestures.test.ts 3/3: applyToRefs filter, transition, slip drag = one undo step; typecheck ok). NOT done: a draggable effects/transitions palette dropping onto timeline clips (UI; no palette exists yet, skip or do small if time).
Next action: cp6 (re-measure 12 jobs, before/after table), then cp7 (Music Studio toolbars, help, report planning/reports/UX-video-efficiency-b.md); palette drag-drop as follow-up if not done (re-measure 12 jobs), cp7 (Music Studio toolbars, help, report planning/reports/UX-video-efficiency-b.md).
Failing: none
Files in progress (uncommitted): none (pre-existing dirty planning/ files are the runner's)

# Task

Status: ready
Model: sonnet
Id: UX-video-efficiency-b
Release: 1.6.8
Lane: A
Size: large
Depends: UX-video-efficiency (cp1, cp2, cp3 partial done: see planning/reports/UX-video-efficiency.md and docs/spec video-ux-efficiency doc)
Owns: src/renderer (Video Studio toolbars, panels, inspector, layouts; src/renderer/src/ui), test/, planning/app/checks, docs/help, docs/spec
Must-not-touch: native/, export/render pipeline, project data format (UI prefs only)

## Goal
Finish UX-video-efficiency checkpoints 3 (rest) to 7. Original text: planning/CODEX-TASK.md history / queue file of UX-video-efficiency. Binding: DIRECTIVE-2026-11-07-ui-ux-excellence.md, DESIGN-REFINEMENTS-2026-11-07.md.

## Checkpoints
1. Toolbar popover items: add `menu?: {id,label,hint?,run}[]` (menu button) and a `popover` render slot to `ToolbarItem` in src/renderer/src/ui/Controls.tsx so overflow keeps them; move "Select matching" (TimelineView, 3 menu entries) and "Rows" (popover) into the Timeline toolbars. Done when: uiLibrary test covers menu items incl. overflow; TimelineView still passes its tests; typecheck.
2. Selection-context toolbar above the timeline (only actions valid for the selection) plus per-profile show/hide/reorder of toolbar items (UI prefs only) and a shortcut/command for every item. Done when: renderer tests + one harness screenshot.
3. Harness script planning/app/checks/ux-efficiency.mjs: screenshots of toolbars at 1280x800 and overflow; SplitButton entry in the UI gallery. Done when: check passes via planning/hw.ps1.
4. Layout presets (Edit, Trim, Effects/Colour, Audio, Review), saved layouts, icon rails, inspector most-used-first. Done when: harness screenshots at 1280x800, 1440x900, 3440x1440.
5. Direct manipulation gestures with undo tests (as original cp5).
6. Re-measure the 12 jobs (before/after table, at least 25% fewer clicks average, none worse); existing Video Studio tests and export parity unchanged.
7. Music Studio toolbars use the same components; help pages and screenshots updated; report planning/reports/UX-video-efficiency-b.md; split further into 3435g5 if needed.

## Manager decisions
- Popover items stay in the shared Toolbar (no one-off controls); an overflowed menu item opens as a nested menu in the More menu.
- No feature removed or hidden; every action stays in command search.
- Safest option: keep existing Select matching and Rows buttons working unchanged until checkpoint 1 lands.
