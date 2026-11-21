# Task

Status: ready
Model: opus
Agents: claude-opus
Id: UIREVIEW-3715c1b1a
Release: 1.6.12 follow-up (not a release blocker)
Lane: A
Size: small
Depends: 3715c1b1a-FIX-3715c1b-review, 3715c1b1aa-FIX-hw-insert-tooltip-side-warn-contrast
Owns: planning/reports/UIREVIEW-3715c1b1a.md, planning/reports/fidelity (review images only), planning/app/shots/hw-insert-* (new shots only), planning/queue-hold (one polish file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review strictly and independently. Screen: Music › mixer › Effects on <track> › Hardware insert editor, Ping row (shared-mode warning icon, tooltip, rate warning).
Target: no board. Judge against the findings D1-D6 in planning/reports/UIREVIEW-3715c1b.md, docs/spec/ux-guidelines.md, docs/design-system/README.md (+ PATTERNS.md, inventory/visual-identity.md), CURRENT-RULES (help-text rule, all-themes rule, taskbar-safe).
Evidence: planning/app/shots/hw-insert-shared-warning-{mirage,light,hc}-1366x768.png and -1366x768-150.png, the reports planning/reports/3715c1b1a-FIX-3715c1b-review.md and 3715c1b1aa-*.md. If a shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/hw-insert-shared-warning.mjs 1366x768 [1.5]` (and 1440x900).

UX check (ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08): the icon must read as a warning (not help), hit target >= 24 px, tooltip must not hide the rate warning, warn text readable in every theme, keyboard focus visible, no Ping row growth.

## Checkpoints
1. Read EVERY shot yourself (all three themes, 100 % and 150 %) and the old 3715c1b shots for comparison. Quote the harness PASS lines from the builder reports, or re-run the check.
2. Write planning/reports/UIREVIEW-3715c1b1a.md: verdict PASS or FAIL, a table D1..D6: element | expected | app | status (fixed / still open) | severity.
3. Review-loop cap (runner-enforced): this is the second review of 3715c1b. Do NOT queue another fix task in planning/queue; any remaining difference goes to ONE file in planning/queue-hold (visual polish). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).
