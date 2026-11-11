# Task

Status: done
Model: opus
Id: UIREVIEW-UX-preview-empty-background-right-click
Release: next private build
Lane: A
Size: small
Depends: UX-preview-empty-background-right-click
Owns: planning/reports/UIREVIEW-UX-preview-empty-background-right-click.md, planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently.
Screen: Video (and Music Video when preview is available) empty-preview background context menu â€” Add background â–¸, Split background â–¸, Rename backgroundâ€¦.
Targets: owner request 2026-11-10 21:56 (no concept board; judge against CURRENT-RULES menu style + owner wording).
Evidence: planning/reports/UX-preview-empty-background-right-click.md and shots under planning/app/shots/ux-preview-empty-bg/.

UX check: duplicate controls; wrong priority tier; unclear labels; actions not undoable / not via command ops; panel context menu must remain unchanged; Gradient disabled reason honest.

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Confirm panel menu was not changed.
2. Write planning/reports/UIREVIEW-UX-preview-empty-background-right-click.md: verdict PASS or FAIL + difference table.
3. If high/medium: one fix task in queue-b then a new UIREVIEW. If PASS: Status done.
Never change product code. Commit the report (git add -f).

## Manager decisions (from builder)
- Gradientâ€¦ disabled until BgSource supports gradients.
- Library picks via Library submenu (Owns-bounded).
- Music Video page without music has no preview; menu is shared PreviewPanels.


## Moved from lane B (2026-11-11T09:46:32)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

