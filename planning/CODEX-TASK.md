# Task

Status: done
Model: opus
Id: UIREVIEW-UX-properties-montage-vs-selection-tabs
Release: next private build
Lane: A
Size: small
Depends: UX-properties-montage-vs-selection-tabs
Owns: planning/reports/UIREVIEW-UX-properties-montage-vs-selection-tabs.md, planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently.
Screen: Video / Music Video Advanced Properties â€” Montage | Selection switcher, headers, empty Selection state, Montage project summary.
Targets: owner request 2026-11-10 22:01 (no concept board; judge against CURRENT-RULES + owner wording: clear whole-video vs selection, instant switch, auto-select, empty state + Show Montage).
Evidence: planning/reports/UX-properties-montage-vs-selection-tabs.md and shots in planning/reports/UX-properties-montage-vs-selection-tabs/.

UX check: mode confusion; missing icons/labels; empty state discoverability; Combined double-title clutter; Ctrl+1/2 discoverability; Multi â€œMixedâ€ still honest.

## Checkpoints
1. Read EVERY app shot yourself (Read the images).
2. Write planning/reports/UIREVIEW-UX-properties-montage-vs-selection-tabs.md: verdict PASS or FAIL + difference table.
3. If high/medium: one fix task in queue-b then a new UIREVIEW. If PASS: Status done.
Never change product code. Commit the report (git add -f).

## Manager decisions (from builder)
- modeByStudio on InspectorPrefs (UI-only).
- Montage reuses existing project sections; rename stays in title bar.
- Mixed values remain in ClipInspector (Must-not-touch editors).
- Ctrl+1 / Ctrl+2 scoped to the Properties panel.


## Moved from lane B (2026-11-11T09:46:33)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

