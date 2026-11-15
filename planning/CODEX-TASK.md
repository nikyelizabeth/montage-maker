# Task

Status: done
Model: opus
Id: UIREVIEW-REACH-09-browser-save-to-library
Release: reachable sweep (next dev build)
Lane: A
Size: small
Depends: REACH-09-browser-save-to-library
Owns: planning/reports/UIREVIEW-REACH-09-browser-save-to-library.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Browser toolbar Save to Library + Media box with Library destination.
Targets: planning/designs/concept/BrowserV5.png (Save to Library chrome).
Evidence: planning/app/shots/reach-09-browser-save-to-library-{mirage,light,hardware,hc}-1366x768.png and docs/help/browser/images/browser-save-to-library-mirage.png from planning/reports/REACH-09-browser-save-to-library.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/reach-09-browser-save-to-library.mjs`.

Builder Codex decisions (Flexible): Save to Library is discoverability chrome over Media (owner keeps Media visible); no Downloads|Captures|Bookmarks strip; no new IPC. Send to project = REACH-10 (MISSING ok).

UX check (owner philosophy): duplicate controls; wrong priority tier; unclear labels; command registry/Ctrl K; small-window usability; keyboard/focus.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images). Also check standing owner rules (menu row; honest UI; tokens).
2. Write planning/reports/UIREVIEW-REACH-09-browser-save-to-library.md: verdict PASS or FAIL; table element | board | app | difference | severity. List MISSING with stated reason (Send to project = REACH-10).
3. If any high or medium difference: write ONE fix task `planning/queue-b/3614b091a-FIX-REACH-09-browser-save-to-library-review.md` and a follow-up review `3614b091b-UIREVIEW-...`. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).


## Moved from lane B (2026-11-15T08:05:28)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

