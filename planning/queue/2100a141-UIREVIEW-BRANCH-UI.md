# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-BRANCH-UI
Release: 1.8.4
Lane: A
Size: small
Depends: BRANCH-UI
Owns: planning/reports/UIREVIEW-BRANCH-UI.md, planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Follow planning/templates/UIREVIEW-TEMPLATE.md.
Screen: the Branches manager dialog (list, new, delete confirm, compare, merge with conflicts, history), the studio-bar branch switcher, File > Branches menu.
There is no board for this screen (board-less): judge against docs/spec/ux-guidelines.md, the Variations manager (same dialog family, same conflict wording) and the owner UX philosophy (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md).
Evidence: planning/reports/BRANCH-UI.md and planning/app/shots/branch-*.png (7 themes, 1366x768). Known open point: no shot of a merge list with real changes or conflicts (the app has no edit hook; that path is covered by test/branchesUi.test.ts) - take one with a harness if you can.

## Checkpoints
1. Read EVERY shot yourself. Check standing owner rules in planning/CURRENT-RULES.md (menu row, help text behind "?", one page selector, taskbar-safe, all themes).
2. Write planning/reports/UIREVIEW-BRANCH-UI.md: verdict PASS/FAIL, difference table (element | expected | app | severity), second table for usability findings.
3. Review-loop cap: at most ONE fix task `2100a141a-FIX-BRANCH-UI-review.md`; leftover differences go to queue-hold.
