# Task

Status: done
Model: opus
Id: UIREVIEW-FIX-CE-slowmo-conform-review
Release: 1.6.17
Lane: A
Size: small
Depends: FIX-CE-slowmo-conform-review
Owns: planning/reports/UIREVIEW-FIX-CE-slowmo-conform-review.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only â€” review-cap: further diffs â†’ queue-hold)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review the FIX round for CE-slowmo-conform strictly and independently. Screen: Video clip inspector Speed group (Conform to project rate / Undo conform (1x)) and timeline Conform â€¦Ã— badge.
Targets: no concept board (feature control); judge against ux-guidelines, shared tokens, Ctrl K (clip.conformToProjectRate / clip.undoConform), and the prior FAIL findings in planning/reports/UIREVIEW-CE-slowmo-conform.md.
Evidence: planning/app/shots/ce-slowmo-conform-{mirage,light,hc}-1366x768.png, docs/help/video/images/ce-slowmo-conform-mirage.png, planning/reports/FIX-CE-slowmo-conform-review.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ce-slowmo-conform.mjs 1366x768`.

UX check (owner philosophy 2026-11-08): duplicate controls; wrong priority tier; unclear labels; missing Ctrl K; 1366x768 usability; honest UI; keyboard/focus. This is the one fix round (review cap); further high/medium diffs go to queue-hold, not another fix.

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check CURRENT-RULES UI rules (menu row; Music Video naming; honest UI; tokens). Confirm Conform + Undo buttons and the timeline Conform â€¦Ã— badge are visibly in-frame (not DOM-only).
2. Write planning/reports/UIREVIEW-FIX-CE-slowmo-conform-review.md: verdict PASS or FAIL, difference table (element | expected | app | difference | severity). List MISSING with reason.
3. If high/medium: do NOT queue another fix (review cap). List remaining items under Not done / queue-hold recommendation. Status: done.
4. If PASS: Status: done. Manager writes SIGNOFF.
Never change product code. Commit the report (git add -f).


## Moved from lane B (2026-11-19T15:28:19)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

