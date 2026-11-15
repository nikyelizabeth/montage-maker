# Task

Status: done
Model: opus
Id: UIREVIEW-CE-sync-lock
Release: 1.6.18
Lane: A (forwarded from B â€” Agents: claude-opus)
Size: small
Depends: CE-sync-lock
Owns: planning/reports/UIREVIEW-CE-sync-lock.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Video Advanced timeline lane headers with Lock (L) and Sync lock (Y) buttons, plus Music row L/Y.
Targets: no dedicated mockup board (patent-safe ripple + sync lock + link groups; familiar NLE lock/sync). Judge against owner UX philosophy and CURRENT-RULES (all themes, screen-reader labels, Ctrl K, help).
Evidence: planning/app/shots/lane-lock-headers-{mirage,light,hc}-1366x768.png and docs/help/video/images/lane-lock-sync-lock-*.png; report planning/reports/CE-sync-lock.md. If a needed shot is missing, re-run `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/lane-lock-headers.mjs 1366x768` after `npm run build`.

UX check: duplicate controls; look-alike buttons; priority tier; unclear labels/tooltips; command registry / Ctrl K; keyboard/focus; 1366 usability; themes (Mirage/Light/HC at minimum).

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check menu row, honest UI, tokens.
2. Write planning/reports/UIREVIEW-CE-sync-lock.md: verdict PASS or FAIL; table element | expected | app | difference | severity. List MISSING with reasons.
3. If any high or medium difference: write ONE fix task `planning/queue/3799a061a-FIX-CE-sync-lock-review.md` (Status: ready, Model: sonnet, Agents: claude,cursor, Lane: B, Owns from CE-sync-lock, Depends: UIREVIEW-CE-sync-lock) and note a new review `3799a061b-UIREVIEW-...` must follow. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).


## Moved from lane B (2026-11-14T20:38:35)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

