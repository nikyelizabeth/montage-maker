# Task

Status: done
Model: opus
Id: UIREVIEW-CE-credits-roll
Release: 1.6.17
Lane: A
Size: small
Depends: CE-credits-roll
Owns: planning/reports/UIREVIEW-CE-credits-roll.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Credits roll generator on Video timeline + CreditsEditor in the clip inspector.
Targets: no concept board (generator feature); use help shots and builder evidence in planning/reports/CE-credits-roll.md.
Evidence: planning/app/shots/ce-credits-{mirage,light,hc}-1366x768.png and docs/help/video/images/ce-credits-*.png. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ce-credits.mjs 1366x768`.

UX check (owner philosophy 2026-11-08): beyond visuals, judge discoverability (Generators + Media + Ctrl K), CreditsEditor clarity (paste, timing, columns), theme readability, small-window usability, keyboard/Ctrl K access. High/medium findings go in one fix task.

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check standing owner rules (menu row; honest UI; tokens).
2. Write planning/reports/UIREVIEW-CE-credits-roll.md: verdict PASS or FAIL, difference table (element | expected | app | difference | severity), usability table.
3. If any high or medium difference: write ONE fix task `planning/queue-b/0400b041a-FIX-CE-credits-roll-review.md` (Status: queued, Model: sonnet, Agents: cursor,claude, Lane: B, Owns from CE-credits-roll, Depends: UIREVIEW-CE-credits-roll) listing differences and requiring a new review `0400b041b-UIREVIEW-...` after. Then set Status: done.
4. If PASS: set Status: done. Manager writes SIGNOFF if needed.
Never change product code in this task. Commit the report (git add -f).


## Moved from lane B (2026-11-19T13:17:28)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

