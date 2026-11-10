# Task

Status: done
Model: opus
Id: UIREVIEW-UX-prefs-theme-and-panel-names
Release: 1.6.10
Lane: A
Size: small
Depends: UX-prefs-theme-and-panel-names
Owns: planning/reports/UIREVIEW-UX-prefs-theme-and-panel-names.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this change; review it strictly and independently.
Screen / behaviour: Preferences Appearance + Accessibility (audit F21) â€” one Theme control (tiles), checkboxes beside labels, placeholder "Search settings"; Video + Music Video timeline row labels (audit F23) â€” same naming source (Main / B-roll / B-roll N for unnamed panels).
Targets: audit intent in planning/reports/ux/UX-AUDIT-2026-11.md F21 + F23 (Flexible). Compare against pre-change evidence `planning/app/shots/ux-audit-*-preferences.png`, `ux-audit-*-video-advanced.png`, `ux-audit-*-combined.png` vs builder shots.
Evidence: planning/app/shots/ux-prefs-theme-and-panel-names/* and planning/reports/UX-prefs-theme-and-panel-names.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-prefs-theme-and-panel-names.mjs`.

UX check (owner philosophy): no duplicate Theme control; checkbox next to its words; full placeholder at 1366; same project shows the same timeline panel names in Video and Music Video; every-theme readability of Preferences.

## Checkpoints
1. Read EVERY evidence PNG yourself (prefs at both sizes; all themes at 1366; video-advanced + music-video). Also check standing owner rules (menu row; honest UI).
2. Write planning/reports/UIREVIEW-UX-prefs-theme-and-panel-names.md: verdict PASS or FAIL, table element | intent | app | difference | severity. List MISSING with reason.
3. If any high or medium difference: write ONE fix task `planning/queue/3492g1a-FIX-UX-prefs-theme-and-panel-names-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns from parent builder where safe, Depends: UIREVIEW-UX-prefs-theme-and-panel-names) and require a new review `3492g1b-UIREVIEW-...` after it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (from builder)
- F21: keep theme tiles; drop Theme dropdown.
- F21: Accessibility uses shared Checkbox; placeholder "Search settings".
- F23: role names (Main / B-roll) promoted to `timelinePanelLabel` for Video + Music Video; inspector/menus keep `panelLabel` ("Panel N").


## Moved from lane B (2026-11-10T12:49:22)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

