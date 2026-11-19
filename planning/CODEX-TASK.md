## STATE (updated 2026-11-19 by Claude)
Last commit: see git log (report commit)
Done: review report written, verdict PASS (0 high/medium, 4 low)
Next action: none; manager writes SIGNOFF
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Id: UIREVIEW-CE-clip-normalize
Release: 1.6.17
Lane: A
Size: small
Depends: CE-clip-normalize
Owns: planning/reports/UIREVIEW-CE-clip-normalize.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Video clip inspector â€” Masking, sound and crop (Normalize loudness + Noise gate).
Targets: no concept board for this control (feature task); judge against ux-guidelines, shared tokens, and discoverability (Ctrl K: Normalize clip loudness / Clip noise gate on/off).
Evidence: planning/app/shots/ce-clip-normalize-{mirage,light,hc}-1366x768.png and docs/help/video/images/ce-clip-normalize-*.png; report planning/reports/CE-clip-normalize.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ce-clip-normalize.mjs 1366x768`.

UX check (owner philosophy 2026-11-08): duplicate controls; wrong priority tier; unclear labels; missing Ctrl K; 1366x768 usability; honest UI. High/medium findings â†’ ONE fix task then a new review.
## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check CURRENT-RULES UI rules (menu row; Music Video naming; honest UI; tokens).
2. Write planning/reports/UIREVIEW-CE-clip-normalize.md: verdict PASS or FAIL, difference table (element | expected | app | difference | severity). List MISSING with reason.
3. If high/medium: write ONE fix `planning/queue-b/0400b052a-FIX-CE-clip-normalize-review.md` (Depends: UIREVIEW-CE-clip-normalize) and note a follow-up UIREVIEW `0400b052b-â€¦`. Then Status: done.
4. If PASS: Status: done. Manager writes SIGNOFF.
Never change product code. Commit the report (git add -f).


## Moved from lane B (2026-11-19T15:28:19)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

