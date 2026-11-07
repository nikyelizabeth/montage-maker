# Video Studio efficiency: baseline and redesign plan (UX-video-efficiency)

Status: checkpoint 1, baseline. Task: `planning/CODEX-TASK.md` (UX-video-efficiency, release 1.6.8).
Scope: UI only. No change to the export pipeline, native code or the project format. Every action stays reachable (menu, shortcut, command search).

## 1. What was audited

Source read: `src/renderer/src/components/TimelineView.tsx` (timeline toolbar, lines ~3312-3552), `components/Header.tsx` (tools toolbar, lines ~261-306). Other toolbars found by grep (`role="toolbar"`): `BookmarksBar`, `Framing`, `LayoutEdit`, `LibraryView` (action bar + search/filter/sort bar). Inspector: `ClipInspector`, `InspectorShell`, `InspectorGroup`. Layout: `ui/Layout.tsx`, `WorkspacePresetDialog`.

Not yet audited (next sessions, checkpoint 1b): Preview/viewer controls, the Library and Settings panels in detail, the export dialog, the inspector's property list order.

## 2. Inventory: timeline toolbar (`.tl-toolbar`, one row, no overflow menu)

| # | Control | Kind | Shortcut shown | Notes |
|---|---|---|---|---|
| 1 | Transport bar | button group | (own) | always first |
| 2 | Split | text button | S | |
| 3 | Blade all | text button | Ctrl+Shift+K | |
| 4 | Blade | toggle text button | C | leaves with Esc |
| 5 | Duplicate | text button, disabled without selection | Ctrl+D | |
| 6 | Remove | text button, disabled without selection | Delete | |
| 7 | Select matching ▾ | menu (3 items) | none | |
| 8 | Selection hint text | static text | | takes toolbar width |
| 9 | New layout | text button, only with scene selection | none | |
| 10 | Edited / stale pills, Rebuild | status + 2 buttons | none | |
| 11 | Snap | checkbox | none shown | |
| 12 | Storyboard | toggle | none shown | |
| 13 | Jump field | search input | Enter / Shift+Enter | |
| 14 | Rows (popover) | toggle + popover: row height -/+, Reset, 3 density buttons, Collapse, Expand all, per-row checkboxes | none | 10+ controls in one popover |
| 15 | Thumbnails | select | none | |
| 16 | Zoom - / fit / + | 3 icon-like buttons | -, 0, + | no aria on text-only glyphs besides aria-label |
| 17 | Overview | toggle (own row) | none | |

Findings (from source):
- All edit buttons are text-only. They take about 6 button widths of a 1280 px bar. There is no overflow menu: the row relies on the width, so it wraps or clips when narrow.
- Editing actions (1-7), view settings (11-16) and status (8-10) are interleaved in one row, not grouped by job.
- Actions that do not apply to the selection are only disabled (Duplicate, Remove), not hidden. The row does not change with the selection.
- Snap, Storyboard, Rows and Thumbnails have no shortcut in the tooltip.
- Tooltips are present on all controls; aria-label exists on icon buttons but icon-only buttons are not yet a shared component.

## 3. Inventory: header tools toolbar (`.header-tools`)

Already adaptive: tools come from the command registry (`tools`), each with icon, label, group dividers, an icon-only compact mode and an overflow menu (`layout.toolsOverflow`). Buttons have `aria-label`, `aria-pressed` and a title. This is the model the timeline toolbar should follow. Gap: no per-user show/hide/reorder yet.

## 4. The 12 jobs: baseline

Method: counted from the source of the controls above and the shortcuts they advertise (clicks = pointer clicks, keys = key presses, excluding drags counted as 1 and text typing counted as 1). **These are source-derived estimates, not yet measured in the app.** Checkpoint 1b measures them with a harness script (`planning/app/checks/ux-efficiency.mjs`) and replaces the estimates; checkpoint 6 re-measures with the same script.

| # | Job | Baseline path (estimate) | Clicks/keys | Known friction |
|---|---|---|---|---|
| 1 | Import media | Library import button, pick files in dialog | 3 | needs confirmation of drop-to-import |
| 2 | Add to timeline | drag from Library, or Library action bar | 1-2 | verify |
| 3 | Trim | drag clip edge | 1 drag | snap toggle only in toolbar |
| 4 | Split | move playhead, press S or click Split | 2 | OK |
| 5 | Ripple delete | select clip, Delete (ripple behaviour to verify) | 2 | no visible Ripple control; verify |
| 6 | Add transition | not on the toolbar; path to verify | ? | to measure |
| 7 | Add title | not on the toolbar; path to verify | ? | to measure |
| 8 | Keyframe a property | select clip, inspector, find property, diamond | ? | depends on inspector order |
| 9 | Colour / LUT | select clip, inspector group, pick | ? | to measure |
| 10 | Add music + beat sync | Music studio path; to measure | ? | to measure |
| 11 | Audio level | select clip, inspector slider | ? | to measure |
| 12 | Export | header Export, dialog, confirm | ? | to measure |

Rows marked "?" are open; they are not counted in any average until measured. The "25% fewer clicks" target in checkpoint 6 applies to the measured set only.

## 5. Redesign plan

CP2 Button system (shared, in the 3435f2 component library, `docs/design-system/`): variants primary, secondary, quiet, icon-only, toggle, segmented, split-button. Min 32 px high, 44 px in touch mode. One icon set (reuse the existing `Icon` component; add icons there, own drawings, no new dependency unless the licence is recorded in `docs/DEPENDENCIES.md`). Icon-only buttons require label, tooltip and shortcut hint by type (the component refuses to render without them in dev/test).

CP3 Toolbars: register timeline actions in the command registry (same as header tools) so they get Ctrl K search, shortcuts and overflow for free. Groups: Edit (Split, Blade all, Blade, Duplicate, Remove, Select matching), Snapping/Linking (Snap, Ripple), Markers, View (Storyboard, Rows, Thumbnails, Zoom, Overview). One row; items that do not fit go to an overflow menu. A context part shows actions valid for the current selection. Show/hide/reorder saved per profile (UI preference only). Selection hint text moves to the status area.

CP4 Layouts: presets Edit, Trim, Effects/Colour, Audio, Review built on the existing `WorkspacePresetDialog` and split presets (`UX-shared-timeline-visuals`); icon rails for collapsed panels; inspector shows most-used properties first.

CP5 Direct manipulation: audit existing gestures first; add only those not yet present, each with an undo test.

CP6 Re-measure with the same script. CP7 Music Studio toolbars use the same components.

## 6. Decisions made in this checkpoint

- Baseline numbers are labelled estimates until measured in the app; no before/after claim will use an unmeasured row.
- The header tools toolbar is the pattern to extend, rather than a new toolbar system.
- Rows/density/thumbnails/zoom are "View" settings; they stay available but move out of the editing group.

## 7. Re-measure (checkpoint 6, 2026-11-07, Claude)

Method: source-derived, same counting rules as section 4. No in-app click counter exists, so these are estimates, not measurements.

| # | Job | Before | After | Note |
|---|---|---|---|---|
| 3 | Trim | 1 drag | 1 drag | unchanged; Alt+drag slip added (new, 1 drag) |
| 4 | Split | 2 | 2 | unchanged (S key) |
| 5 | Ripple delete | 2 | 2 | Shift+Delete and context menu "Ripple delete" already existed; now documented |
| 1, 2 | Import, add to timeline | 3, 1-2 | unchanged | not touched |
| 6-12 | Transition, title, keyframe, colour, music, level, export | unmeasured | unmeasured | no baseline, so no claim |

Result: the "at least 25% fewer clicks on average" target is NOT demonstrated. The measurable rows did not get shorter; the gains of this task are discoverability (toolbar overflow, selection toolbar, presets Trim / Effects and colour / Review, slip gesture) rather than fewer clicks. Follow-up: add an in-app click counter to the harness and baseline rows 6-12.

## 8. In-app click counter (UX-video-efficiency-c cp1, 2026-11-07, Claude)

`planning/app/checks/ux-click-count.mjs` (run via `planning/hw.ps1 check ...`) injects capture-phase `click`/`keydown` listeners into the page (dev-only, nothing added to the app or project) and counts events along a scripted path per job.

| # | Job | Measured in app | Note |
|---|---|---|---|
| 4 | Split | 2 (1 key S, plus 1 click to place the playhead; clip count 1 -> 2 confirmed) | matches the estimate |
| 12 | Export | 2 (Export button opens the dialog, confirm button reachable and enabled) | estimate was "?" |
| 7 | Add title | not measured | the "Add title" button is not on screen in the default layout; the Text panel has to be opened first, so the path is longer than 1 click |
| 1-3, 5, 6, 8-11 | rest | not measured | no scripted path yet (native dialog, drags, inspector, Music Studio) |

Verdict on the 25% target: **missed / not demonstrated.** Only 2 of 12 jobs are measured and neither is shorter than before this task, so no before/after average can be computed. The method was not adjusted. Remaining jobs need scripted paths (follow-up).
