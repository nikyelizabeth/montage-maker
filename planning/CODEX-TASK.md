## STATE (updated 2026-11-07 by Claude)
Last commit: (CP2 commit pending) 1.6.8 UX: timeline row heights
Done: CP1 (bfdcde49), CP2 code (FILL_MAX.normal 34, MUSIC_H 28; screenshot deferred to CP6 run)
Next action: CP3 one 150 px header row per Music/Overlays/Text track in TimelineView.tsx (replace group rows).
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-video-timeline-tracks-c
Release: 1.6.8
Lane: A
Size: large
Depends: UX-video-timeline-tracks-b
Owns: Video Studio Advanced timeline presentation (src/renderer/src/components/TimelineView.tsx, OverviewStrip.tsx, AdvancedView.tsx, ui/ timeline pieces, src/shared/timelineView.ts, their CSS)
Must-not-touch: native/, export pipeline, project format, Quick (wizard) mode behaviour

## Why
Remainder of UX-video-timeline-tracks-b after CP1 (commit bfdcde49: M/S/label hover tips and header shot planning/app/shots/ux-video-timeline-headers.png).

## Checkpoints (each: commit, typecheck, relevant tests)
2. Clip row heights: video ~34 px, audio ~28 px at default zoom. Done when: screenshot shows them and timelineView tests pass.
3. One 150 px header row per track for Music/Overlays/Text (colour band, name, sub-label, M/S) instead of the old tree group rows with ~75 px labels. Done when: screenshot with the mixer drawer closed.
4. Section ruler (Intro/Road/Coast from markers/sections when present) above the time ruler. Done when: unit test for section derivation + screenshot.
5. Shared Playhead flag/glow; Select/Trim tool modes only if the mode exists (else MISSING). BAR|BEAT|TICK block next to TIMECODE only when the project has music. Done when: screenshot.
6. Re-run ux-video-fidelity-shot.mjs with the mixer drawer OPEN, recompose reports/fidelity/video-advanced.png (app left, board right), tick the Video checklist, full npm test + build.

## Manager decisions
- Lock and FX buttons stay MISSING (PanelConfig has no lock/FX flag). Do not fake them.
- M/S show only when label width >= 120 and row height >= 18; sub-label only when row height >= 28.
- BAR|BEAT|TICK hidden when the project has no music.
- Header canvas drawing and hit tests live in TimelineView.tsx (headerCtl, headerBtnAt, hover()); the hover tips already exist.
