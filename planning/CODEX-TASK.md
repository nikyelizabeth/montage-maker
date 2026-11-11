## STATE (updated 2026-11-10T23:20 by claude-opus)
Last commit: (this commit) UIREVIEW-UX-home-card-menu-password-and-rename: FAIL
Done: 1, 2, 3
Next action: none (fix task 3481a10b1b1a-FIX-UX-home-card-menu-password-final queued)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-UX-home-card-menu-password-and-rename
Release: next
Lane: A
Size: small
Depends: FIX-UX-home-card-menu-password-and-rename-review-followup
Owns: planning/reports/UIREVIEW-UX-home-card-menu-password-and-rename.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: Home recent-project card "..." menu (unprotected and password-protected projects), Add password dialog launch. This is the LAST review round per the review-loop cap (CURRENT-RULES 2026-11-10 04:20): further differences go to queue-hold.
Evidence: planning/app/shots/home-card-menu/home-card-menu-unprotected.png, home-card-menu-add-password-dialog.png, home-card-menu-protected.png (check planning/app/checks/ux-home-card-menu-password.mjs, 14/14 pass; re-run via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>` if a shot is missing). Report: planning/reports/FIX-UX-home-card-menu-password-and-rename-review.md.
Judge: no row tooltip covering rows below; menu closes when a dialog opens; rows correct per protect state (Rename, Add/Change/Remove password, Lock now, Reveal, Remove from Home); labels, priority tier, keyboard/focus, all themes (Mirage/Light/High contrast), 1366x768.

## Checkpoints
1. Read EVERY shot yourself. Check standing owner rules in planning/CURRENT-RULES.md (menu row, hidden profiles never shown, honest UI).
2. Write planning/reports/UIREVIEW-UX-home-card-menu-password-and-rename.md: verdict PASS or FAIL, difference table (element | expectation | app | difference | severity), and a second UX table.
3. High/medium finding: write ONE fix task in planning/queue (Status: queued, Opus, Lane A) and stop (no further review round). PASS: Status: done.
Never change product code in this task. Commit the report (git add -f).
