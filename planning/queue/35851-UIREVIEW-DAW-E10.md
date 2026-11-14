# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-E10
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E10
Owns: planning/reports/UIREVIEW-DAW-E10.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review strictly and independently. Screens: Music Studio Arrange view, Takes panel (comp regions: Previous take, Next take, Remove region, keyboard Up/Down/Delete) and Clip inspector > Pitch correction group (Scale, Key, Amount, Speed, Apply pitch correction, Remove correction), plus the New Music Project template choice "Vocal recording (3 tracks)".
No board exists for these controls; compare with the neighbouring shared controls (Stretch & pitch group, Takes panel) for consistency and judge usability.
Evidence: planning/reports/DAW-E10.md, planning/app/shots/daw-e10-comp.png (Mirage, 1920x1080), docs/help/music/images/comp-regions.png. Take what is missing with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/daw-e10-comp.mjs` (extend it for the Pitch correction group shot) in ALL themes (mirage, studio, hardware, light, gray, pink, high contrast) at 1366x768 and 1440x900.

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike buttons with different behaviour (Remove region vs Clear comp vs Remove correction vs Remove stretch); priority tiers; unclear labels (Speed 0 slow, 100 instant); command registry / Ctrl K access (none yet for comp region or pitch correction: judge whether needed); next step obvious; 1366x768 usability; keyboard and focus; accessible names unique.

## Checkpoints
1. Read EVERY app shot yourself and the rules in planning/CURRENT-RULES.md that apply.
2. Write planning/reports/UIREVIEW-DAW-E10.md: verdict PASS or FAIL and a difference table (element | expectation | app | difference | severity) plus the UX table.
3. Review-loop cap: at most ONE fix task `planning/queue/35851a-FIX-DAW-E10-review.md` (same headers, Depends: UIREVIEW-DAW-E10) for high/medium findings, then a new review `35851b-UIREVIEW-DAW-E10-fix.md`; further findings go to queue-hold. Then set Status: done.
Never change product code in this task. Commit the report (git add -f).
