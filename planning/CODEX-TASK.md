## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (cp2 commit "UX-video-efficiency-b cp2")
Done: cp1 (ToolbarItem menu/popover, overflow); cp2 code (selection toolbar shown only with a selection: Duplicate, Remove, Select matching; "Tools" popover to show/hide/reorder edit tools, stored in localStorage mm.toolbar.timeline.default; pure helpers ui/toolbarPrefs.ts; uiLibrary 35 tests incl. prefs, typecheck clean). cp2 harness screenshot NOT yet taken: do it inside cp3 (ux-efficiency.mjs).
Next action: cp3 harness script planning/app/checks/ux-efficiency.mjs (toolbars 1280x800, overflow, selection toolbar, Tools popover) via planning/hw.ps1; SplitButton gallery entry.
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
