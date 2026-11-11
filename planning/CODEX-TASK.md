# Task
Status: done
Model: opus
Id: UIREVIEW-UX-project-lock-button-and-lock-with-app
Release: next private build
Lane: A
Size: small
Depends: UX-project-lock-button-and-lock-with-app
Owns: planning/reports/UIREVIEW-UX-project-lock-button-and-lock-with-app.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently.
Screen: studio second toolbar project-title area (tiny project-lock) and Preferences â†’ Security ("Lock open projects when the app locks").
Evidence: planning/app/shots/project-lock/toolbar-no-project-lock.png, toolbar-with-project-lock.png, prefs-security-lock-open-projects.png and planning/reports/UX-project-lock-button-and-lock-with-app.md. No concept board for this owner request â€” judge against the owner's wording in the parent task and CURRENT-RULES (menu row, honest UI, tokens).

UX check (owner philosophy): duplicate controls; look-alike app Lock vs tiny project-lock; priority tier; labels/tooltips; command registry / Ctrl+Alt+L; Home return after project lock; app stays unlocked.

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Check standing owner rules in planning/CURRENT-RULES.md.
2. Write planning/reports/UIREVIEW-UX-project-lock-button-and-lock-with-app.md: verdict PASS or FAIL, table element | expected | app | difference | severity. List MISSING with reasons.
3. If any high or medium difference: write ONE fix task `planning/queue-b/3481a10c1a-FIX-UIREVIEW-UX-project-lock-button-and-lock-with-app.md` (Status: queued, Model: sonnet, Agents: cursor, claude, Lane: B, Owns from parent, Depends: this review) listing every difference and that a new review `3481a10c1b-UIREVIEW-...` must follow. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).


## Moved from lane B (2026-11-10T22:02:47)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

