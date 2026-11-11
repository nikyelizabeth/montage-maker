# Task

Status: done
Model: opus
Id: UIREVIEW-UX-home-today-round4
Release: 1.6.11
Lane: A
Size: small
Depends: UX-home-today-round4
Owns: planning/reports/UIREVIEW-UX-home-today-round4.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

## Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Home Round 4 (week summary, resume-at, health badges, pinned tools).
Targets: planning/designs/concept/HomeV7.png.
Evidence: planning/reports/fidelity/home-today-round4-v7.png, planning/app/shots/fixtures/home-today-round4.png and planning/reports/UX-home-today-round4.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-today-round4.mjs`.

UX check (owner philosophy): duplicate controls; wrong priority tier; unclear labels; actions not in command registry; next step not obvious; 1366 usability; keyboard/focus. Mode badges intentionally hidden until modes exist â€” treat as MISSING with reason, not a visual FAIL, unless the builder showed a fake mode badge.

## Checkpoints
1. Read HomeV7.png and the app shot yourself (Read the images). Check standing owner rules (menu row; Music Video naming; honest UI; tokens).
2. Write planning/reports/UIREVIEW-UX-home-today-round4.md: verdict PASS or FAIL, difference table (element | board | app | difference | severity). List MISSING with stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue-b/3554h21a-FIX-UIREVIEW-UX-home-today-round4.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: B, Owns from parent builder UX-home-today-round4, Depends: UIREVIEW-UX-home-today-round4) listing every difference + done-when (re-shoot + Read both + compare), and that a new review `3554h21b-UIREVIEW-...` must follow. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- Builder (cursor): never invent weekly/health numbers; modes hidden until real; resume/week/pins in UI prefs only.


## Moved from lane B (2026-11-11T06:22:19)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

