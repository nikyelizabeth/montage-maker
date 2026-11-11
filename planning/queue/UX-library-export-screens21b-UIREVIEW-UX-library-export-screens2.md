# Task

Status: queued
Model: opus
Agents: claude-opus
Id: UX-library-export-screens21b-UIREVIEW-UX-library-export-screens2
Release: 1.6.11
Lane: A
Size: small
Depends: UX-library-export-screens21a-FIX-UX-library-export-screens2-review
Owns: planning/reports/UX-library-export-screens21b-UIREVIEW-UX-library-export-screens2.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline, planning/queue (no new fix task: review-loop cap, leftovers go to queue-hold)

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Library (filter strip, places, selection bar, inspector) after fix round 1.
Target: planning/designs/concept/LibraryV1.png. Previous review: planning/reports/UIREVIEW-UX-library-export-screens2.md. Fix report: planning/reports/UX-library-export-screens21a-FIX-UX-library-export-screens2-review.md.
Evidence: planning/app/shots/ux-library-export-screens2/library-chips-{mirage,light,hc}-1440x900.png and library-chips-mirage-1366x768.png; side-by-side planning/reports/fidelity/UX-library-export-screens21a-sbs.png. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-library-export-screens2.mjs` if needed.

UX check: as in planning/templates/UIREVIEW-TEMPLATE.md (second table: duplicate controls, priority tiers, labels, registry/Ctrl K access, 1366x768 usability, keyboard/focus). Verify the five previous findings are fixed.

## Checkpoints
1. Read the board PNG and every app shot yourself.
2. Write planning/reports/UX-library-export-screens21b-UIREVIEW-UX-library-export-screens2.md: verdict PASS or FAIL, difference table (element | board | app | difference | severity), usability table, MISSING items with reasons.
3. Review-loop cap: this is the last review round. Remaining differences are listed in the report for queue-hold (visual polish v5); do not queue another fix.
Never change product code. Commit the report (git add -f).
