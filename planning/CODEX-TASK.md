# Task

Status: done
Model: opus
Id: UIREVIEW-UX-undo-in-studio-bars
Release: 1.6.9
Lane: A
Size: small
Depends: UX-undo-in-studio-bars
Owns: planning/reports/UIREVIEW-UX-undo-in-studio-bars.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this change; review it strictly and independently.
Screen / behaviour: Undo/Redo placement (audit F9) â€” present next to the project name on Video Quick, Video Advanced, Music and Music Video bars; absent on Library, Browser, Jobs, Split and Convert page bars. Menu and Ctrl+Z/Y stay.
Targets: audit intent in planning/reports/ux/UX-AUDIT-2026-11.md F9 (Flexible; no board pixel match required beyond honest placement).
Evidence: planning/app/shots/ux-undo-in-studio-bars/* and planning/reports/UX-undo-in-studio-bars.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-undo-in-studio-bars.mjs`.

UX check (owner philosophy): wrong-tier controls on non-editing pages; missing Primary Undo where editing happens; registry honesty (`edit.undo` / `edit.redo`); small-window (1366) and every-theme readability of the undo cluster.

## Checkpoints
1. Read EVERY evidence PNG yourself (studio bars with Undo, page bars without, theme shots). Also check standing owner rules (menu row; Music Video naming; honest UI).
2. Write planning/reports/UIREVIEW-UX-undo-in-studio-bars.md: verdict PASS or FAIL, table element | intent | app | difference | severity. List MISSING with reason.
3. If any high or medium difference: write ONE fix task `planning/queue/3490f1a-FIX-UX-undo-in-studio-bars-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns from parent builder where safe, Depends: UIREVIEW-UX-undo-in-studio-bars) and require a new review `3490f1b-UIREVIEW-...` after it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (from builder)
- Undo kept on Video Quick (editing studio surface); removed only from non-editing page bars.
- Placement immediately after the project name; clicks via `runCommand('edit.undo'|'edit.redo')`.


## Moved from lane B (2026-11-10T12:49:21)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

