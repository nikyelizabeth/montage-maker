# Task

Status: queued
Model: sonnet
Id: FIX-mix-view-add-row-1366
Release: 1.6.10
Lane: A
Size: small
Depends: UX-mix-view-polish-shots
Owns: src/renderer/src/styles.css (Mix view and docked mixer rules only), planning/app/checks/ux-music-mix-shot*.mjs, planning/reports/fidelity/music-mix-*-1366x768.png
Must-not-touch: native/, mixer data model, project format, planning/CODEX-TASK.md

# Goal
`hw.ps1 check planning/app/checks/ux-music-mix-shot-1366.mjs` has 2 FAILs at 1366x768:
1. `Add group / Add return not clipped by the bar below` (addBottom 684 > limit 676).
2. `docked faders fill the dock height, Add group still reachable` (slack -9, faderH 90, dockH 455).

## Checkpoints
1. Fix the Mix view row heights so the Add group / Add return row ends above the bar at 1366x768 (grep the selectors first, never read styles.css whole). Done when check 1 passes at 1366x768 and 1440x900 still passes.
2. Fix the docked mixer dock-fill/slack at 1366x768. Done when check 2 passes at both sizes.
3. Re-shoot the six PNGs, run the focused tests for any CSS-class tests, full `npm test` before the last commit (CSS change), commit `(Claude)`.

## Manager decisions
- Fix in CSS only; no mixer data model change; Master M/S stays unbuilt.
