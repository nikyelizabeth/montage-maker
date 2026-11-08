## STATE (updated 2026-11-08 by claude)
Last commit: see git log (UX-timeline-elements-side-by-side)
Done: CP1 (Music + states + Combined empty-state shots), CP2 (side-by-side + report checklist), CP3 (help images)
Next action: follow-up 3444f9ca-UX-timeline-combined-shot (Combined shot with video + music).
Failing: ux-timeline-shots "combined studio shown" check (project has no video; "No video yet")
Files in progress (uncommitted): none

Status: done
Model: sonnet
Id: UX-timeline-elements-side-by-side
Release: 1.6.8
Lane: A
Size: small
Depends: UX-timeline-playhead-elements-d (CP1-4, 6 done)
Owns: planning/app/checks/ux-timeline-shots.mjs, planning/reports/fidelity/, docs/help/timeline/
Must-not-touch: native/, export pipeline, project data format

## Goal
Finish CP5 of UX-timeline-playhead-elements-d: Combined-studio shots, the six-state evidence, and the side-by-side PNG against the timeline board.

## Manager decisions (already made)
- Music and Video dark 1440 shots already exist and are in docs/help/timeline/images/ (ux-timeline-shots.mjs now finds the studio menu via `[aria-label$="(switch Studio)"]`).
- In/Out flags and MarkerPin are not mounted in the Music Arrangement (the music model has no In/Out/markers); canvas-drawn markers stay in TimelineView. Mark these MISSING-by-model in the checklist, not as failures.

## Checkpoints
1. Extend ux-timeline-shots.mjs with a Combined studio shot, plus states: playhead scrub, Shift-drag loop band, hover line, selected clip with trim bubble, overview Follow/Zoom. Done when: PNGs exist in planning/app/shots/ for Music, Video, Combined.
2. Compose planning/reports/fidelity/timeline-elements-side-by-side.png (board left, app right) and a PASS/MISSING checklist in planning/reports/fidelity/SIGNOFF.md entry request. Done when: file exists and every element is PASS or MISSING with a reason.
3. Light-theme shots copied into docs/help/timeline/images/ with `npm run help:shot`. Done when: README images match the current UI.
