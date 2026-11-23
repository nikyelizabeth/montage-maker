## STATE (updated 2026-11-23 by claude-opus)
Last commit: a66997808 NOTES-panel (parent)
Done: 1, 2, 3 (FAIL medium; fix file planning/queue-hold/2170a02b-FIX-NOTES-panel-review.md)
Next action: none — task done; manager moves the fix file from queue-hold.
Failing: none (review only; no tests run, no code changed)
Files in progress (uncommitted): planning/reports/UIREVIEW-NOTES-panel.md, planning/queue-hold/2170a02b-FIX-NOTES-panel-review.md, planning/CODEX-REPORT.md, planning/CODEX-LOG.md

# Task

Status: done
Kind: uireview
Model: opus
Agents: claude-opus
Id: UIREVIEW-NOTES-panel
Release: project-notes
Lane: A
Size: small
Depends: NOTES-panel
Owns: planning/reports/UIREVIEW-NOTES-panel.md, planning/reports/fidelity/ (review images only), planning/queue-hold/ (ONE fix file only if FAIL medium+)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md, baselines, product code

# Goal
Independent UI review (owner 2026-11-08). You did NOT build this screen.
Targets: ProjectNotes.png, ProjectNotes-light.png, ProjectNotes-video.png, ProjectNotes-ultrawide.png.
Evidence: shots listed in planning/reports/NOTES-panel.md. Read board PNGs and app shots yourself.

UX check: duplicate controls; wrong priority tier; unclear labels; missing command registry; clutter; 1366x768; keyboard/focus. Protected-tier board deviations = high.

## Checkpoints
1. Read EVERY target board PNG and EVERY app shot (Read images).
2. Write planning/reports/UIREVIEW-NOTES-panel.md: PASS/FAIL + table element|board|app|difference|severity. List MISSING with reason.
3. If high/medium: write ONE fix task planning/queue-hold/2170a02a-FIX-NOTES-panel-review.md (Status: queued, Model: opus, Lane: A, Depends: UIREVIEW-NOTES-panel, Owns from parent) listing each difference + done-when (re-shoot + compare) + require follow-up review 2170a02b-UIREVIEW-NOTES-panel-fix.md (copy this structure). Cap: one UIREVIEW â†’ one FIX â†’ one re-review.
4. If PASS: Status done. Manager SIGNOFF.

Never change product code. Commit report with git add -f.
