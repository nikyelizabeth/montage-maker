## STATE (updated 2026-11-08 by claude)
Last commit: see git log (UX-timeline-combined-shot)
Done: CP1, CP2
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-timeline-combined-shot
Release: 1.6.8
Lane: A
Size: small
Depends: UX-timeline-elements-side-by-side
Owns: planning/app/checks/ux-timeline-shots.mjs, planning/reports/fidelity/, docs/help/timeline/
Must-not-touch: native/, export pipeline, project data format

## Goal
Get a Combined studio shot that shows a video timeline plus music lanes, and inspect the hover, scrub, trim-bubble states against TimelineElementsV1.

## Checkpoints
1. In ux-timeline-shots.mjs make a project with video panels and a music clip (makeProject, then add audio through Command Search "Add audio"). Done when: ux-tl-combined-1440-dark.png shows video clips and music lanes, not "No video yet".
2. Inspect ux-tl-state-hover-line/playhead-scrub/selected-clip PNGs against the board; list PASS/MISSING in planning/reports/UX-timeline-combined-shot.md. Done when: every element PASS or MISSING with a reason.

## Manager decisions
- Music has no In/Out/markers: MISSING-by-model, not a failure.
- SIGNOFF.md stays manager-only.
