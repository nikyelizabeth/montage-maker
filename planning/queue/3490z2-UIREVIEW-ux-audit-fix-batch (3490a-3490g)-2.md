# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UIREVIEW-ux-audit-fix-batch (3490a-3490g)-2
Release: 1.6.10
Lane: A
Size: small
Depends: FIX-ux-audit-fix-batch (3490a-3490g)-review
Owns: planning/reports/UIREVIEW-ux-audit-fix-batch (3490a-3490g)-2.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer, independent (you did not build it). Re-review the screens of the UX-audit fix batch after 3490z1: Video Quick and Advanced bars, Music Video bar (with and without music), Music bar and File/Media menus, Library first run. Check every row of Table 2 in planning/reports/UIREVIEW-ux-audit-fix-batch (3490a-3490g).md (U1, U2, L1–L3) and that F2–F9, F10, F13 stay fixed (Table 1 there).

## Checkpoints
1. `npm run build`, then via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check <script>`: `planning/app/checks/ux-audit-shots.mjs 1366x768`, `ux-combined-bar-fit.mjs`, `arch-b2-slice.mjs`. Read every resulting shot you judge (do not rely on the builder's report), in Mirage, Light, High contrast, and glance Studio/Hardware/Gray/Pink bars (all-themes gate).
2. Write the report: verdict PASS/FAIL, table element | previous review | app | difference | severity, and the usability table (duplicates, look-alikes, tier, labels, registry/Ctrl K access, 1366 usability, keyboard/focus).
3. Review-loop cap (manager 2026-11-10 04:20): this is the last round. If high/medium differences remain, do NOT queue another fix; write them under "Not done" and list a queue-hold item for visual polish v5 in the report. Then set Status: done. The manager writes SIGNOFF.
Never change product code. Commit the report (git add -f).
