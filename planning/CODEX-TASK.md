# Task
Status: done
Model: opus
Id: UIREVIEW-UX-branded-splash-screen
Release: next private milestone
Requested: 2026-11-10
Lane: A
Size: small
Depends: UX-branded-splash-screen
Owns: planning/reports/UIREVIEW-UX-branded-splash-screen.md, planning/reports/UX-branded-splash-screen (review notes only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this splash; review it strictly and independently.
Target: planning/mockups/splash/splash-animation-preview.html (owner-approved final) + LogoOptical / login brand treatment.
Evidence: planning/reports/UX-branded-splash-screen/splash-1s.png, splash-4s.png, splash-built.html, and the builder report planning/reports/UX-branded-splash-screen.md.

## Checkpoints
1. Read the preview HTML (and any concept splash board if present) and BOTH app shots yourself (Read the images). Check CURRENT-RULES brand rules (A1 Sharp Peaks + MONTAGE MIRAGE; always brand gradient, never accent-tinted).
2. Write planning/reports/UIREVIEW-UX-branded-splash-screen.md: verdict PASS or FAIL; table element | board | app | difference | severity. Separate MISSING-with-reason (wire follow-up items are not visual fails if HTML already matches).
3. If any high/medium difference in the splash HTML itself: write ONE fix task `planning/queue-b/3491c1a-FIX-UX-branded-splash-screen-review.md` (Lane B, Owns from parent builder: splashHtml + tests + reports) and require a new review `3491c1b-UIREVIEW-...`. Then set Status: done.
4. If PASS: set Status: done. Manager writes SIGNOFF.

Never change product code in this task. Commit the report (`git add -f`).


## Moved from lane B (2026-11-10T10:09:49)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

