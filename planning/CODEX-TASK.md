# Task

Status: done
Model: opus
Id: UIREVIEW-UX-home-card-menu-password-and-rename
Release: next private build
Lane: A
Size: small
Depends: UX-home-card-menu-password-and-rename
Owns: planning/reports/UIREVIEW-UX-home-card-menu-password-and-rename.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Home project card â‹¯ / right-click menu (Add passwordâ€¦ / Change passwordâ€¦ / Remove passwordâ€¦ / Lock now / Renameâ€¦).
Targets: no dedicated concept board â€” judge against owner wording in the parent task + existing Home card / ProjectProtection dialog patterns.
Evidence: planning/app/shots/home-card-menu/home-card-menu-unprotected.png, home-card-menu-protected.png and planning/reports/UX-home-card-menu-password-and-rename.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-card-menu-password.mjs`.

UX check (owner philosophy): duplicate controls; wrong priority tier; unclear labels; actions not through existing ProjectProtection / rename / lock paths; locked-card black rule; menu discoverability on â‹¯ and right-click.

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check standing owner rules (menu row; Private Browsing wording N/A here; honest UI).
2. Write planning/reports/UIREVIEW-UX-home-card-menu-password-and-rename.md: verdict PASS or FAIL, difference table (element | expected | app | difference | severity).
3. If any high or medium difference: write ONE fix task `planning/queue-b/3481a10b1a-FIX-UX-home-card-menu-password-and-rename-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: B, Owns copied from the parent builder task, Depends: this UIREVIEW) and require a new review `3481a10b1b-UIREVIEW-...` after it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions
- Builder kept password IPC inside existing ProjectProtection dialogs; Lock now via project.lock; rename via project.rename.
- Protected+unlocked detection uses open Continue project + locked-preview set (no new main probe API).


## Moved from lane B (2026-11-10T21:22:54)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

