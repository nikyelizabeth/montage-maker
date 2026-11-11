# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-FIX-UIREVIEW-UX-home-today-card
Release: 1.6.11
Lane: A
Size: small
Depends: FIX-UIREVIEW-UX-home-today-card
Owns: planning/reports/UIREVIEW-FIX-UIREVIEW-UX-home-today-card.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, planning/queue (no further fix task: review-loop cap)

# Goal
UI reviewer (template planning/templates/UIREVIEW-TEMPLATE.md). You did NOT build this. Review the Home Today card position and the Storage card after the fix round in planning/reports/FIX-UIREVIEW-UX-home-today-card.md.
Boards: planning/designs/concept/HomeV3.png, HomeV7.png. Evidence: planning/app/shots/fixtures/home-today-card.png, home-storage-card.png, home-storage-card-{mirage,light,hc}.png. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-today-card.mjs` if needed.

## Checkpoints
1. Read every board PNG and app shot yourself. Check: Today directly under Recent projects, whole card visible at 1440x900 (and judge 1366x768); Storage card has proportion bar, one summary line, ONE "Clean up N safely..." button (disabled + readable at 0 B in all themes); confirm still required; usability table (second table per template).
2. Write the report with verdict and difference table.
3. Review-loop cap: remaining differences go to planning/queue-hold (list them in the report), no new fix task. Set Status: done.
