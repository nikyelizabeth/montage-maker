# Task

Status: done
Model: opus
Id: UIREVIEW-UX-home-today-card
Release: 1.6.11
Lane: A
Size: small
Depends: UX-home-today-card
Owns: planning/reports/UIREVIEW-UX-home-today-card.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Home Today card + Storage card.
Targets: planning/designs/concept/HomeV3.png (Today strip) and HomeV7.png (storage + mode badges).
Evidence: planning/reports/fidelity/home-today-v3.png, planning/app/shots/fixtures/home-today-card.png, home-storage-card.png and planning/reports/UX-home-today-card.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-today-card.mjs`.

UX check (owner philosophy 2026-11-08): beyond matching the board, also judge duplicate controls, look-alike buttons, priority tiers, unclear labels, command registry / Ctrl K, next step obviousness, clutter, 1366 usability, keyboard/focus. Builder deviations OK only if Flexible-tier and recorded; Protected-tier deviations are high.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images). Check standing owner rules (menu row; Music Video naming; AI button + estimate; honest UI; tokens).
2. Write planning/reports/UIREVIEW-UX-home-today-card.md: verdict PASS or FAIL, difference table (element | board | app | difference | severity). List MISSING with stated reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue-b/3554h1a-FIX-UIREVIEW-UX-home-today-card.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: B, Owns from parent builder, Depends: UIREVIEW-UX-home-today-card) listing every difference + done-when (re-shoot + Read both + compare), and that a new review `3554h1b-UIREVIEW-...` must follow. Then set Status: done.
4. If PASS: set Status: done. Manager writes SIGNOFF.
Never change product code. Commit the report (`git add -f`).

## Manager decisions
- Parent builder (cursor) shipped Today + Storage; Round 4 / mode badges are in 3554h2 (not failures if listed MISSING with reason).


## Moved from lane B (2026-11-10T19:33:01)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

