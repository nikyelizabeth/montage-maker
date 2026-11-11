# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-export-several-versions
Release: 1.6.11
Lane: A
Size: small
Depends: UX-export-several-versions
Owns: planning/reports/UIREVIEW-UX-export-several-versions.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Export window goal
list with the new "Also make" versions group and the estimate's "Made together" row.
Targets: the Export window boards in planning/designs/concept/INDEX.md (Normal/Advanced export) and docs/spec/ux-guidelines.md.
Evidence: the shots listed in planning/reports/UX-export-several-versions.md. If a needed shot is missing, take it with the existing check
script via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` (mirage/light/hc; 1440x900 and 1366x768).

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): duplicate controls; look-alike
buttons with different behaviour; wrong priority tier; unclear labels/tooltips; next step not obvious; clutter; 1366x768 usability;
keyboard/focus; all 7 themes readable. High/medium usability findings go in the fix task like visual ones.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself. Check the standing owner rules in planning/CURRENT-RULES.md that apply
   (menu row; estimate chip; honest UI: no control that does nothing; help text behind "?"; tokens/typography).
2. Write planning/reports/UIREVIEW-UX-export-several-versions.md: verdict PASS or FAIL, then a table: element | board | app | difference |
   severity (high/medium/low). List MISSING items with their stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue/3514nbb1a-FIX-UIREVIEW-UX-export-several-versions.md` (Status:
   ready, Model: opus, Agents: claude-opus, Lane: A, Owns copied from the parent task, Depends: UIREVIEW-UX-export-several-versions)
   listing every difference with the done-when (re-shoot + Read both images + compare). Review-loop cap: at most one fix round.
   Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).
