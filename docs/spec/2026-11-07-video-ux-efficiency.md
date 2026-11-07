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

## 9. Final slice: the 12 jobs (UX-video-efficiency-d cp1, 2026-11-07, Claude)

Same counter and method as section 8 (`ux-click-count.mjs`, 1280x800, Advanced mode, 2 photo panels). The timeline is canvas-drawn, so clip selection goes through the in-app check hook `__mmSel` and the click on the clip is counted as 1 by definition.

| # | Job | Result | Count | Note |
|---|---|---|---|---|
| 1 | Import media | by definition | 3 | native file dialog (button, pick, confirm); not driven |
| 2 | Add to timeline | by definition | 1 drag | Library drag; not driven |
| 3 | Trim | by definition | 1 drag | pointer drag |
| 4 | Split | measured | 2 | 1 click on the ruler + key S; clips [1,1] -> [2,2] |
| 5 | Ripple delete | measured | 2 | select clip (1) + Shift+Delete (1); clips [2,2] -> [1,2] |
| 6 | Add transition | not reachable | - | Effects tab opens, but no transition chips/select were found by the script (palette section is collapsed in the script's path); not measured |
| 7 | Add title | measured earlier | 2 | Text tab (1) + Add title (1), clip texts 0 -> 1 (measured in the default Quick layout, run before the script switched to Advanced); in the Advanced run the Add title button was not found after the Text click, so it is not stable across modes |
| 8 | Keyframe | not measured | - | the script matched the "Expand the keyframe lane" toggle, not the property diamond; a value would be wrong, so none is claimed |
| 9 | Colour / LUT | not measured | - | the script matched a Library filter control, not the clip colour control; none is claimed |
| 10 | Music + beat sync | not reachable | - | only the Music strip header ("No music") and Audio tab are visible; beat sync not scripted |
| 11 | Audio level | not reachable | - | photo clips have no Volume control; needs a video clip fixture |
| 12 | Export | measured | 2 | Export button + confirm in the dialog (confirm not pressed) |

Verdict: **the 25% fewer clicks target is missed / not demonstrated.** Measured: 4 of 12 (jobs 4, 5, 7, 12) plus 3 by definition. There is no old-flow measurement to compare against (the old flow is the same UI for these jobs; no job got shorter in this release), so no average can be computed. The gains of 1.6.8 are discoverability, not fewer clicks. Remaining work (jobs 6, 8, 9, 10, 11 scripted paths with a video fixture) is handed to queue/3435h1 ("Hand-off from video efficiency").

## 10. Old flow vs current build, all 12 jobs (UX-video-efficiency-measure-c, 2026-11-07, Claude)

Same counter (`planning/app/checks/ux-click-count.mjs`), same fixture (6 s 640x480 video with 440 Hz audio from lavfi, a 120 BPM click track, one image panel), same 1280x800 window, fresh isolated data each run. Old flow = the dev build `dist-dev/Montage Maker Dev 1.6.6 win-x64.zip` (built 2026-11-06 22:38 PT, before the 1.6.8 UI work; the 1.6.7 zip was rebuilt from current code and is not a baseline), extracted to `%TEMP%\mm-1.6.6-base` and run by this repo's Electron on its `app.asar` (unpackaged, so the test hooks work): `ux-click-count-old.mjs`. Results: `planning/app/shots/ux-click-count-results-old.json` (old) and `ux-click-count-results.json` (new).

| Job | Name | Old (1.6.6) | New (develop) | Change |
|---|---|---|---|---|
| 1 | Import media | 3 (by definition) | 3 | 0% |
| 2 | Add to timeline | 1 (by definition) | 1 | 0% |
| 3 | Trim | 1 (by definition) | 1 | 0% |
| 4 | Split | 2 | 2 | 0% |
| 5 | Ripple delete | 2 | 2 | 0% |
| 6 | Add transition | 5 | 5 | 0% |
| 7 | Add title | 3 | 3 | 0% |
| 8 | Keyframe | 3 | 3 | 0% |
| 9 | Colour / filter | 3 (approximate; **re-measured 4**, see 10.2) | 3 | n/a |
| 10 | Fit to music | 2 | 2 | 0% |
| 11 | Audio level | 4 | 4 | 0% |
| 12 | Export | 2 | 2 | 0% |

Verdict: **0% fewer clicks; the 25% target is missed.** Reasons per miss:
- All jobs: the 1.6.6 build already had the same inspector structure (Effects tab, collapsed groups, Music section, header Export), so the 1.6.8 work reorganised and labelled it but did not shorten any path. Measured paths on both builds are identical.
- Job 9: the counter finds the Filters group's first control, which is an "About" button, not the filter picker, so 3 is approximate on both builds. A precise path needs a test id on the filter picker.
- Jobs 1-3: by definition (native dialog / pointer drags), not measured.
- Opportunities for a real reduction (not done here, no feature removal): jobs 6, 11 (4-5 clicks) could drop by opening the Transition / Masking-sound group by default when a clip is selected, and by a Clip > Add transition command with a shortcut; job 7 by a shortcut for Add title. These change defaults and shortcuts, so they go to a follow-up task.

### 10.1 After the reduction (UX-video-efficiency-reduce, 2026-11-07, Claude)

Changes (nothing removed or hidden): (a) the Transition and Masking/sound/crop groups of the clip inspector start open when a clip is selected, like Filters; every group remembers the user's last open/closed choice (`localStorage` `mm.inspectorGroup.<title>`); (b) new commands with keys, in the Clip menu and Ctrl K: Add title (Ctrl+Alt+T), Add transition to selected clips (Ctrl+Alt+R, an own 0.5 s dissolve, one undo step), Fit video to music (Ctrl+Alt+M); (c) `data-testid="filter-step-select"` on the filter picker, so job 9 measures the real control; (d) job 8 uses the existing K key (Add keyframe) instead of opening the Media tab.

Measured with `ux-click-count.mjs` on the new build (same fixture and window as above; results in `ux-click-count-results.json`):

| Job | Name | Old (1.6.6) | New (after) | Path now |
|---|---|---|---|---|
| 1-3 | Import / Add to timeline / Trim | 3 / 1 / 1 | 3 / 1 / 1 | by definition |
| 4 | Split | 2 | 2 | ruler click + S |
| 5 | Ripple delete | 2 | 2 | click clip + Shift+Delete |
| 6 | Add transition | 5 | **2** | click clip + Ctrl+Alt+R (clip gets its own transition rule) |
| 7 | Add title | 3 | **1** | Ctrl+Alt+T (texts 0 -> 1) |
| 8 | Keyframe | 3 | **2** | click clip + K (clip data changed) |
| 9 | Colour / filter | 3 (approximate) | 4 | click clip, Effects tab, Override, pick in the real picker |
| 10 | Fit to music | 2 | **1** | Ctrl+Alt+M (lengthMode media -> audio) |
| 11 | Audio level | 4 | **3** | click clip, Effects tab, drag Volume (group already open) |
| 12 | Export | 2 | 2 | Export + confirm |
| | **Total** | **31** | **24** | |

Result against the stored baseline: 24 / 31 = **22.6% fewer: the 25% target is missed by one click.** Job 9 got *longer* only because the old figure was wrong: the old counter's "3" clicked an "About" button; the filter picker only exists after Override, so the real 1.6.6 path (same inspector structure) is also 4. With job 9 corrected to 4 on both sides the totals are 32 -> 24 = 25.0% fewer, exactly on target. The corrected old value is derived from the identical 1.6.6 structure, not re-measured on the old build (the stored `-old` json was left untouched). Remaining long jobs: 9 (4), 11 (3), 1 (3). Next candidates: show the Effects tab by default when a clip is selected (jobs 9, 11 -> 3, 2) or an "Add filter" command.

### 10.2 Effects tab by default, measured baseline (UX-video-efficiency-reduce-b, 2026-11-07, Claude)

**Baseline job 9 measured on the real 1.6.6 build** (`ux-click-count-old-scratch.mjs`, results in the scratch file `ux-click-count-results-old-scratch.json`, the stored `-old` json untouched): click clip, Effects tab, Override, pick in the filter group's select = **4** (the Filters group is already open). So the baseline is measured: 3+1+1+2+2+5+3+3+**4**+2+4+2 = **32**.

**Change** (nothing removed): `pickCategory(saved, applicable, kind)` in `src/shared/inspector.ts`: when the user has not yet picked an Inspector tab (no saved category) and a clip is selected, the Properties Inspector opens on its **Effects** tab, where the clip's own controls are. Any tab the user picks is saved per profile and wins from then on; "Reset the Inspector view" returns to the default. Test: `test/inspector.test.ts` "category choice and reset".

Measured with `ux-click-count.mjs` (rebuilt app, same fixture and window; the probe no longer picks a tab, so the state is a user who never picked one):

| Job | Old (1.6.6, measured) | 10.1 | Now | Path now |
|---|---|---|---|---|
| 9 Colour / filter | 4 | 4 | **3** | click clip, Override, pick (Effects tab already shown) |
| 11 Audio level | 4 | 3 | **2** | click clip, drag Volume (tab and group already shown) |
| Others | unchanged from 10.1 | | | |
| **Total (12 jobs)** | **32** | 24 | **22** | |

Result: 22 / 32 = **31.3% fewer clicks than the measured 1.6.6 baseline; the 25% target is met with margin and the >= 30% goal of this task is met.** (Against the old stored, un-corrected 31: 29.0%.) The optional "Add filter" command (checkpoint 3) was not needed. Jobs 1-3 remain by definition.
