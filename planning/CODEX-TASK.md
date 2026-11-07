## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (cp3 partial: grouped Edit tools toolbar)
Done: cp1 (audit, estimated baseline). cp2 partial: library already had primary/secondary/ghost(quiet)/danger, IconButton (label required), selected toggle, SegmentedControl, Toolbar with overflow; added SplitButton + test. cp3 partial: ui Toolbar got group separators + hint tooltips (groupBreakBefore); TimelineView Split/Blade all/Blade | Duplicate/Remove now render through it with overflow (uiLibrary 16/16, typecheck OK). Not yet harness-screenshotted.
Also done (2026-11-07 later): Snap (pressed toggle) and Storyboard moved into a "Timeline view" Toolbar (groups snapping/view); typecheck OK, uiLibrary 16/16; no test/harness referenced the old checkbox.
Next action: cp3 rest: move Select matching and Rows into the toolbars, selection-context toolbar, per-profile show/hide/reorder; then cp1b harness script ux-efficiency.mjs (screenshots); gallery entry for SplitButton; cp4-7 or split into 3435g3/g4 follow-ups.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-video-efficiency
Release: 1.6.8
Lane: A
Size: large (split into 3435g3/3435g4 follow-ups yourself if needed; keep names sorting before 3435h)
Depends: UX-shared-timeline-visuals
Owns: src/renderer (Video Studio: toolbars, buttons, panels, inspector, layouts; shared button/icon components), test/, planning/app/checks, docs/help, docs/spec
Must-not-touch: native/, export/render pipeline, project data format (UI prefs only)

## Goal
Owner 2026-11-07 04:12 PT: the redesign must also make buttons and layouts MORE EFFICIENT, not only restyled - especially in the visual (video) editor. Fewer clicks, clearer controls, less clutter, same features. Follows the approved design standard (planning/roadmap/DECISION-2026-11-07-visual-design-standard.md).

## Checkpoints
1. Audit + baseline: list every toolbar/button/panel in Video Studio; measure clicks/keystrokes and pointer travel for the 12 most common jobs (import, add to timeline, trim, split, ripple delete, add transition, add title, keyframe a property, colour/LUT, add music + beat sync, adjust audio level, export). Write docs/spec/<date>-video-ux-efficiency.md with the baseline table and the redesign plan. Done when: doc committed.
2. Button system (shared, used app-wide): primary / secondary / quiet / icon-only / toggle / segmented / split-button variants with token sizes (min 32 px height, 44 px touch targets in touch mode), one consistent icon set (our own or a permissive icon library, licence checked), every icon-only button has a tooltip + shortcut hint + aria-label. Done when: catalogue entries + tests.
3. Toolbars: group by job (Edit tools | Snapping/Linking | Markers | View), one row, overflow menu instead of wrapping; context toolbar above the timeline shows only actions valid for the current selection; customizable (show/hide/reorder, saved per profile); keyboard shortcut for every toolbar action. Done when: renderer tests + harness screenshots.
4. Layouts: workspace presets (Edit, Trim, Effects/Colour, Audio, Review) one click or shortcut, saved custom layouts, panel collapse to icon rails, the adjustable viewer/timeline split, inspector shows the selected clip's most-used properties first with the rest in collapsible groups; no dead space at 1280x800, sensible use at 4K/ultrawide. Done when: harness screenshots of each preset at 1280x800, 1440x900, 3440x1440.
5. Direct manipulation over dialogs where safe: trim/slip/roll handles on clips, drag transitions onto edits, drag effects onto clips, inline rename, right-click menus with the same actions; dialogs only for destructive or multi-field actions. Done when: tests for each gesture + undo.
6. Re-measure the 12 jobs: target at least 25% fewer clicks on average and no job worse; table before/after in the report. Done when: report shows the numbers; all existing Video Studio tests, harness checks and export parity pass unchanged.
7. Apply the same button system and toolbar rules to the Music Studio toolbars (consistency), help pages/screenshots updated; report planning/reports/UX-video-efficiency.md, Status: done.

## Manager decisions
- No feature is removed or hidden without a path to it (menu, shortcut, command search); command search lists every action.
- Mirage identity and themes from 3435h apply; this task defines the shared button/toolbar components that 3435h then rolls out app-wide.

Owner-shared design review 2026-11-07 04:46 PT: apply planning/roadmap/DESIGN-REFINEMENTS-2026-11-07.md (sections relevant to this task are binding acceptance; responsive table section 5 applies to every screen you touch).


Owner UI/UX directive 2026-11-07 05:05 (roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md) is binding: use the 3435f2 component library/tokens and 3435f3 registries; preserve every feature (reachability test passes).
