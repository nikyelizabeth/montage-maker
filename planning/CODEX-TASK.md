## STATE (updated 2026-11-11 by Claude)
Last commit: see git log (UIREVIEW report)
Done: review report written, verdict FAIL, fix task queued in queue-b
Next action: none (task done); fix 3481a12b21a then review 3481a12b21b
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Id: UIREVIEW-FIX-add-track-via-right-click
Release: next private build
Lane: A
Size: small
Depends: FIX-add-track-via-right-click
Owns: planning/reports/UIREVIEW-FIX-add-track-via-right-click.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently.
Screen: Music Arrangement track list + Music Video combined music lanes â€” add-track placement after owner decision â€œJust make it right-click.â€
No concept board (bug fix). Targets: owner rules in the parent task (no in-list Add audio / add-track buttons; right-click Add track â–¸; toolbar green Add track kept; empty hint â€œRight-click to add a trackâ€).
Evidence: planning/reports/FIX-add-track-via-right-click/*.png and the parent report. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/fix-add-track-via-right-click.mjs`.

UX check (owner philosophy): duplicate controls; wrong priority tier; unclear labels; actions not in command registry; next step not obvious; 1366 usability; keyboard/focus. High/medium findings â†’ one fix task.

## Checkpoints
1. Read EVERY app shot in planning/reports/FIX-add-track-via-right-click/ yourself (Read the images). Check CURRENT-RULES that apply (menu row; Music Video naming; honest UI).
2. Write planning/reports/UIREVIEW-FIX-add-track-via-right-click.md: verdict PASS or FAIL, table: element | expected (owner) | app | difference | severity. List MISSING with reasons.
3. If any high or medium difference: write ONE fix task `planning/queue-b/3481a12b21a-FIX-UIREVIEW-FIX-add-track-via-right-click.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: B, Owns from parent, Depends: this review) and note a new review `3481a12b21b-UIREVIEW-...` must follow. Then set Status: done.
4. If PASS: set Status: done. Manager SIGNOFF.
Never change product code. Commit the report (`git add -f`).


## Moved from lane B (2026-11-11T00:38:29)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

