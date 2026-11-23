## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) UIREVIEW-NOTES-timeline: FAIL 3 medium
Done: cp1, cp2, cp3 (fix task 2170a05a in queue-hold)
Next action: none (task done; manager SIGNOFF after fix + re-review)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Kind: uireview
Model: opus
Agents: claude-opus
Id: UIREVIEW-NOTES-timeline
Release: project-notes
Lane: A
Size: small
Depends: NOTES-timeline
Owns: planning/reports/UIREVIEW-NOTES-timeline.md, planning/reports/fidelity/ (review images only), planning/queue-hold/ (ONE fix file only if FAIL medium+)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md, baselines, product code

# Goal
Independent UI review (owner 2026-11-08). You did NOT build this screen.
Targets: ProjectNotes.png, ProjectNotes-video.png.
Evidence: shots listed in planning/reports/NOTES-timeline.md. Read board PNGs and app shots yourself.

UX check: duplicate controls; wrong priority tier; unclear labels; missing command registry; clutter; 1366x768; keyboard/focus. Protected-tier board deviations = high.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot (Read images).
2. Write planning/reports/UIREVIEW-NOTES-timeline.md: PASS/FAIL + table element|board|app|difference|severity. List MISSING with reason.
3. If high/medium: write ONE fix task planning/queue-hold/2170a05a-FIX-NOTES-timeline-review.md (Status: queued, Model: opus, Lane: A, Depends: UIREVIEW-NOTES-timeline, Owns from parent) listing each difference + done-when (re-shoot + compare) + require follow-up review 2170a05b-UIREVIEW-NOTES-timeline-fix.md (copy this structure). Cap: one UIREVIEW â†’ one FIX â†’ one re-review.
4. If PASS: Status done. Manager SIGNOFF.

Never change product code. Commit report with git add -f.
