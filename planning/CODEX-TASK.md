# Task

Status: done
Model: opus
Id: UIREVIEW-UX-library-first-run-state
Release: 1.6.9
Lane: A
Size: small
Depends: UX-library-first-run-state
Owns: planning/reports/UIREVIEW-UX-library-first-run-state.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this change; review it strictly and independently.
Screen / behaviour: Library first-run empty state (audit F13) â€” fresh profile shows Create your Library only (no â€œLibrary folder not found / reconnect the driveâ€); remembered-but-missing folder still shows reconnect. Create / Choose folder actions stay.
Targets: audit intent in planning/reports/ux/UX-AUDIT-2026-11.md F13 (Flexible; honest UI, not pixel board match).
Evidence: planning/app/shots/ux-library-first-run-state/* and planning/reports/UX-library-first-run-state.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-library-first-run-state.mjs`.

UX check (owner philosophy): error copy only when a remembered Library is gone; first-run must not look broken; every-theme readability of the empty state.

## Checkpoints
1. Read EVERY evidence PNG yourself (fresh create-only per theme; missing reconnect). Also check standing owner rules (menu row; honest UI).
2. Write planning/reports/UIREVIEW-UX-library-first-run-state.md: verdict PASS or FAIL, table element | intent | app | difference | severity. List MISSING with reason.
3. If any high or medium difference: write ONE fix task `planning/queue/3490g1a-FIX-UX-library-first-run-state-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns from parent builder where safe, Depends: UIREVIEW-UX-library-first-run-state) and require a new review `3490g1b-UIREVIEW-...` after it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (from builder)
- `rootMissing` only when settings.libraryDir remembers a path that is gone; first-run default path is create-only.
- `closed-library-placeholder` treated as create, not reconnect.
- Shared `libraryNonePhase` selects NoLibrary copy; qa:ui missing-library fixture still exercises reconnect (no baseline refresh).


## Moved from lane B (2026-11-10T12:49:21)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

