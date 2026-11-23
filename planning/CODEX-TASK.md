# Task

## STATE (updated 2026-11-23 by claude-opus)
Last commit: (this commit) UIREVIEW-NOTES-lyrics-follow: FAIL one medium
Done: cp1, cp2, cp3 (fix file planning/queue-hold/2170a03a-FIX-NOTES-lyrics-follow-review.md)
Next action: none — manager moves 2170a03a from queue-hold when ready
Failing: none
Files in progress (uncommitted): none (unrelated pre-existing dirty paths left untouched)

Status: done
Kind: uireview
Model: opus
Agents: claude-opus
Id: UIREVIEW-NOTES-lyrics-follow
Release: project-notes
Lane: A
Size: small
Depends: NOTES-lyrics-follow
Owns: planning/reports/UIREVIEW-NOTES-lyrics-follow.md, planning/reports/fidelity/ (review images only), planning/queue-hold/ (ONE fix file only if FAIL medium+)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md, baselines, product code

# Goal
Independent UI review (owner 2026-11-08). You did NOT build this screen.
Targets: ProjectNotes.png, ProjectNotes-light.png.
Evidence: shots listed in planning/reports/NOTES-lyrics-follow.md. Read board PNGs and app shots yourself.

UX check: duplicate controls; wrong priority tier; unclear labels; missing command registry; clutter; 1366x768; keyboard/focus. Protected-tier board deviations = high.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot (Read images).
2. Write planning/reports/UIREVIEW-NOTES-lyrics-follow.md: PASS/FAIL + table element|board|app|difference|severity. List MISSING with reason.
3. If high/medium: write ONE fix task planning/queue-hold/2170a03a-FIX-NOTES-lyrics-follow-review.md (Status: queued, Model: opus, Lane: A, Depends: UIREVIEW-NOTES-lyrics-follow, Owns from parent) listing each difference + done-when (re-shoot + compare) + require follow-up review 2170a03b-UIREVIEW-NOTES-lyrics-follow-fix.md (copy this structure). Cap: one UIREVIEW â†’ one FIX â†’ one re-review.
4. If PASS: Status done. Manager SIGNOFF.

Never change product code. Commit report with git add -f.
