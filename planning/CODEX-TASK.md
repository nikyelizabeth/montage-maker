# Task
Status: done
Model: opus
Id: UIREVIEW-REACH-11-hd-3-offline-help-viewer
Release: reachable sweep (next dev build)
Lane: A
Size: small
Depends: FIX-REACH-11-hd-3-offline-help-viewer-review
Owns: planning/reports/UIREVIEW-REACH-11-hd-3-offline-help-viewer.md, planning/reports/fidelity (review images only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT) â€” follow-up after FIX-REACH-11 (single round, review-loop cap). You did NOT build this screen; review it strictly and independently. Screen: Help panel Guides â†’ Offline reference + opened Markdown page (HD-3), plus Ctrl K HELP palette.

Targets: planning/designs/concept/NotifyHelpV1.png (Help panel intent) if present; else judge against docs/help/settings/in-app-help.md + ADDENDUM-UX-DESIGN-PHILOSOPHY (no SPEC panel chrome).

Evidence (re-shot by the fix): planning/app/shots/reach-11-offline-help-{mirage,light,gray,pink,hc}-1366x768.png, reach-11-offline-help-ctrlk-mirage-1366x768.png (must show Command Search palette + HELP rows), reach-11-offline-help-kbd-{focus,esc}-mirage-1366x768.png; builder report planning/reports/FIX-REACH-11-hd-3-offline-help-viewer-review.md. Prior FAIL report: planning/reports/UIREVIEW-REACH-11-hd-3-offline-help-viewer.md.

Prior medium findings to re-check: (1) single page title, (2) nested lists not literal `- ` run-on, (3) Ctrl K shot shows the palette. Prior low: meta has no raw `.md` path; back link focus visible.

UX check: duplicate controls; offline pages discoverable via Help menu/F1/?/Ctrl K; protected/offline honesty (no network claim); keyboard/focus; 1366 usability.

## Checkpoints
1. Read EVERY target board PNG (if present) and EVERY app shot yourself (Read the images).
2. Write/overwrite planning/reports/UIREVIEW-REACH-11-hd-3-offline-help-viewer.md: verdict PASS or FAIL, difference table (element | board | app | difference | severity). List MISSING with reason separately. Confirm the three prior mediums are fixed or still open.
3. If any high or medium difference: note them in the report under Not done. Do NOT queue a second fix (review-loop cap â€” further polish goes to queue-hold). Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).


## Moved from lane B (2026-11-15T10:32:33)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

