## STATE (updated 2026-11-10 by claude)
Last commit: see git log (report commit)
Done: review report written (FAIL, 1 medium group), fix 3481a12b1a + review 3481a12b1b queued
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: opus
Id: UIREVIEW-UX-timeline-track-groups-collapsible
Release: next private build
Lane: A
Size: small
Depends: UX-timeline-track-groups-collapsible
Owns: planning/reports/UIREVIEW-UX-timeline-track-groups-collapsible.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently.
Screen: Music Arrangement track section/purpose-group headers (collapse + summary lanes) and Video timeline purpose-group labels/collapse.
Targets: no dedicated concept board (Flexible-tier owner request) â€” judge against Preferences collapse pattern + owner taxonomy in the task.
Evidence: planning/reports/UX-timeline-track-groups-collapsible.md and its PNG folder; planning/app/shots/ux-track-groups-*.png.

UX check (owner philosophy): duplicate controls; look-alike buttons; priority tier; labels/tooltips; command registry; small-window usability; keyboard/focus. High/medium findings â†’ one fix task then a new review.

## Checkpoints
1. Read EVERY app shot in planning/reports/UX-timeline-track-groups-collapsible/ (Read the images). Check CURRENT-RULES that apply (Music Video naming, menu row, honest UI).
2. Write planning/reports/UIREVIEW-UX-timeline-track-groups-collapsible.md: verdict PASS or FAIL; table element | expected | app | difference | severity.
3. If any high/medium difference: write ONE fix task `planning/queue/3481a12b1a-FIX-UIREVIEW-UX-timeline-track-groups-collapsible.md` (Lane A, Owns from parent builder task, Depends this review) and require a follow-up `3481a12b1b-UIREVIEW-â€¦`. Then set Status: done.
4. If PASS: set Status: done. Manager writes SIGNOFF.

Never change product code in this task. Commit the report (git add -f).

## Manager decisions (builder)
1. Grouping is view-only; project track order on disk unchanged.
2. Video Effects/Adjustment deferred until a band exists.
3. Collapse state in `mm.trackGroups.*` localStorage, not the project file.


## Moved from lane B (2026-11-10T20:53:17)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

