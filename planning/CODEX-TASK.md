## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (UX-app-wide-design-standard-b3 cp1-3)
Done: cp1, cp2, cp3
Next action: none, task done (report planning/reports/UX-app-wide-design-standard-b3.md)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-app-wide-design-standard-b3
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-app-wide-design-standard-b2 (cp1 done)
Owns: src/renderer (styles.css), docs/help, planning/app/checks, docs/spec, planning/reports
Must-not-touch: native/, export/render pipeline, security/encryption logic (visuals only), saved project data

## Goal
Finish B1: screenshots and final validation. Token restyle of shell surfaces is done in b2 cp1 (lock banner, Home tile; other shell surfaces had no raw radius/shadow).

## Checkpoints
1. New harness check in planning/app/checks (run via `planning/hw.ps1 check ...`): Mirage + one other theme at 1280x800 and 4K for Settings > Appearance, Home, login/lock, a dialog, a menu, a toast, Command search. Done when PNGs exist in planning/app/shots.
2. Copy with `npm run help:shot -- <src> <dst>` into docs/help/settings/images and reference them from the Appearance help page. Done when files exist and the page links them.
3. Existing privacy harness check passes; then full `npm test` and `npm run build` once; extend planning/reports/UX-app-wide-design-standard-b.md with real output.

## Manager decisions (already made)
- Visual alignment only; no behaviour change; tokens only, no raw colours.
- Screenshots are agent-run, not owner by-eye checks.
