# Task

Status: done
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Id: UIREVIEW-R12b-input-presets
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-input-presets
Owns: planning/reports/UIREVIEW-R12b-input-presets.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Multi-input / band setup dialog (Labs `labs.inputPresets` on) opened from Music mixer **Band setupâ€¦**.
Targets: no concept board yet â€” review against docs/help/music/input-presets.md + builder report planning/reports/R12b-input-presets.md + owner UX philosophy (ADDENDUM-UX-DESIGN-PHILOSOPHY). Prefer a follow-up mockup task if layout needs a board.
Evidence: take desktop-mode shots with Labs flag on (mirage/light/hc; 1440x900 and 1366x768) via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check â€¦` or the existing harness pattern; store under planning/reports/fidelity/.

UX check: duplicate controls; unclear labels; actions not in command registry; small-window usability; keyboard/focus; Labs-off must hide Band setup entirely.

## Checkpoints
1. Enable Labs `labs.inputPresets`, open Band setup with a multi-input device (or test hooks), Read every app shot.
2. Write planning/reports/UIREVIEW-R12b-input-presets.md: verdict PASS or FAIL + difference/usability tables.
3. If high/medium: one fix task `planning/queue/3619r41a-FIX-R12b-input-presets-review.md` + new review after it. Else Status done.
Never change product code in this task. Commit the report (`git add -f`).

## Manager decisions (from builder)
- Feature ships dark behind Labs until 1.6.11 publishes.
- Monitor UI is off|software only (matches RecMonitor IPC).


## Moved from lane B (2026-11-13T07:54:06)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.





## Manager 2026-11-14 17:53
R12b-input-presets is done (report Result: done). Run the review now.
