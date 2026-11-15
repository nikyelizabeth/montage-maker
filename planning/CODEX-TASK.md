# Task

Status: done
Model: opus
Id: UIREVIEW-REACH-10-browser-send-to-project
Release: reachable sweep (next dev build)
Lane: A
Size: small
Depends: REACH-10-browser-send-to-project
Owns: planning/reports/UIREVIEW-REACH-10-browser-send-to-project.md, planning/reports/fidelity (review images only), planning/queue-b (one fix task file only if FAIL)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Browser toolbar Send to project + Media box (Library on / Send to project bulk CTA) + page context menu item + Captures/Downloads Send actions.
Targets: planning/designs/concept/BrowserV5.png (Send to project chrome / page right-click intent).
Evidence: planning/app/shots/reach-10-browser-send-to-project-{mirage,light,hardware,hc}-1366x768.png and the shots listed in planning/reports/REACH-10-browser-send-to-project.md. If a needed shot is missing, take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/reach-10-browser-send-to-project.mjs`.

UX check (owner philosophy): duplicate controls; look-alike buttons; priority tier; labels/tooltips; command registry / Ctrl K / menu; next step obvious; 1366x768 usability; keyboard/focus. Builder Codex decisions: one open project only (no multi-project submenu); Documents studio target stays dark; Library-first then addAssets.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot yourself (Read the images). Check standing owner rules (menu row; honest UI; tokens).
2. Write planning/reports/UIREVIEW-REACH-10-browser-send-to-project.md: verdict PASS or FAIL, difference table (element | board | app | difference | severity). List MISSING with reason separately.
3. If any high or medium difference: write ONE fix task `planning/queue-b/3614b101a-FIX-REACH-10-browser-send-to-project-review.md` (Status: queued, Model: sonnet, Agents: claude,cursor, Lane: B, Depends: UIREVIEW-REACH-10-browser-send-to-project) and note a follow-up review `3614b101b-UIREVIEW-...` must follow it. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).


## Moved from lane B (2026-11-15T09:07:12)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

