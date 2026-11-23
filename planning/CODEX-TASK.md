# Task

Status: done
Kind: uireview
Model: opus
Id: UIREVIEW-NOTES-track-v2
Release: project-notes
Lane: A
Size: small
Depends: NOTES-track-v2
Owns: planning/reports/UIREVIEW-NOTES-track-v2.md, planning/reports/fidelity/ (review images only), planning/queue-hold/ (ONE fix file only if FAIL medium+)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md, baselines, product code

# Goal
Independent UI review (owner 2026-11-08). You did NOT build this screen.
Targets: ProjectNotes-badges.png, ProjectNotes.png.
Evidence: shots listed in planning/reports/NOTES-track-v2.md. Read board PNGs and app shots yourself.

UX check: duplicate controls; wrong priority tier; unclear labels; missing command registry; clutter; 1366x768; keyboard/focus. Protected-tier board deviations = high.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot (Read images).
2. Write planning/reports/UIREVIEW-NOTES-track-v2.md: PASS/FAIL + table element|board|app|difference|severity. List MISSING with reason.
3. If high/medium: write ONE fix task planning/queue-hold/2170a04a-FIX-NOTES-track-v2-review.md (Status: queued, Model: opus, Lane: A, Depends: UIREVIEW-NOTES-track-v2, Owns from parent) listing each difference + done-when (re-shoot + compare) + require follow-up review 2170a04b-UIREVIEW-NOTES-track-v2-fix.md (copy this structure). Cap: one UIREVIEW â†’ one FIX â†’ one re-review.
4. If PASS: Status done. Manager SIGNOFF.

Never change product code. Commit report with git add -f.


## Moved from lane B (2026-11-23T11:53:44)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

