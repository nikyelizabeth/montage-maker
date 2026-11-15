# Task
Status: done
Model: opus
Id: UIREVIEW-REACH-11-hd-3-offline-help-viewer
Release: reachable sweep (next dev build)
Lane: A
Size: small
Depends: REACH-11-hd-3-offline-help-viewer
Owns: planning/reports/UIREVIEW-REACH-11-hd-3-offline-help-viewer.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only if FAIL)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Help panel Guides â†’ Offline reference + opened Markdown page (HD-3).
Targets: planning/designs/concept/NotifyHelpV1.png (Help panel intent) if present; else judge against docs/help/settings/in-app-help.md + ADDENDUM-UX-DESIGN-PHILOSOPHY (no SPEC panel chrome).
Evidence: planning/app/shots/reach-11-offline-help-{mirage,light,hc}-1366x768.png, reach-11-offline-help-ctrlk-mirage-1366x768.png, docs/help/settings/images/offline-help-viewer-mirage.png; builder report planning/reports/REACH-11-hd-3-offline-help-viewer.md.

UX check: duplicate controls; offline pages discoverable via Help menu/F1/?/Ctrl K; protected/offline honesty (no network claim); keyboard/focus; 1366 usability.

## Checkpoints
1. Read EVERY target board PNG (if present) and EVERY app shot yourself (Read the images).
2. Write planning/reports/UIREVIEW-REACH-11-hd-3-offline-help-viewer.md: verdict PASS or FAIL, difference table (element | board | app | difference | severity). List MISSING with reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue-b/3614b111a-FIX-REACH-11-hd-3-offline-help-viewer-review.md` (Status: queued, Model: sonnet, Agents: claude,cursor, Lane: B, Depends: UIREVIEW-REACH-11-hd-3-offline-help-viewer) and note a follow-up review `3614b111b-UIREVIEW-...` must follow it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).


## Moved from lane B (2026-11-15T09:38:57)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

