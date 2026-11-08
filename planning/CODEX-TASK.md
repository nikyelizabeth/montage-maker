## STATE (updated 2026-11-07T23:50 by claude)
Last commit: (this commit) 1.6.8 UX: timeline header M/S hover tips + shot (UX-video-timeline-tracks-b cp1)
Done: CP1 (screenshot planning/app/shots/ux-video-timeline-headers.png, hover tips in TimelineView hover())
Next action: CP2 clip row heights (video ~34 px, audio ~28 px); note the screenshot shows Music/Overlays/Text still as old group rows with small labels, which the manager additions want as one 150 px header row per track.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-video-timeline-tracks-b
Release: 1.6.8
Lane: A
Size: large
Depends: UX-video-timeline-tracks
Owns: Video Studio Advanced timeline presentation (src/renderer/src/components/TimelineView.tsx, OverviewStrip.tsx, AdvancedView.tsx, ui/ timeline pieces, their CSS)
Must-not-touch: native/, export pipeline, project format, Quick (wizard) mode behaviour

## Why
Remainder of UX-video-timeline-tracks (CP1 done in b41bc27b: 150 px label column, sub-label, M/S).

## Checkpoints (each: commit, typecheck, relevant tests)
1. Harness screenshot of CP1 headers (150 px, M/S toggles) saved under planning/app/shots; add M/S hover tips in the panel-row label hover. Done when: screenshot exists and uiReachability passes.
2. Clip row heights: video ~34 px, audio ~28 px at default zoom (filmstrips and waveforms already drawn, commit 9cf24563). Done when: screenshot shows them.
3. Section ruler (Intro/Road/Coast from markers/sections when present) above the time ruler. Done when: unit test for section derivation + screenshot.
4. Shared Playhead flag/glow in the canvas; Select/Trim tool modes only if the mode exists (else MISSING). Done when: screenshot.
5. Re-run video fidelity harness, recompose reports/fidelity/video-advanced.png, tick the Video checklist, full npm test + build.

## Manager decisions
- Lock and FX buttons are MISSING in track headers: PanelConfig has no lock or FX flag (only gain/mute/solo/eq). Do not fake them.
- LABEL_W_DEFAULT is now 150 (src/shared/timelineView.ts); M/S show only when label width >= 120 and row height >= 18; sub-label only when row height >= 28.
- BAR|BEAT|TICK stays hidden (no tempo in video projects).

## Manager additions 23:12 PT (from video-advanced.png 07:07Z)
- Timeline still shows the old tree rows (Backgrounds / Panels / Music / Overlays / Text) with ~75 px labels: the board has one row per track with 150 px headers (colour band, name, sub-label, Lock/M/S/FX), section ruler + time ruler, filmstrips and waveforms. This is the main gap left in Video â€” finish it in this task.
- Counter: add the BAR | BEAT | TICK block next to TIMECODE when the project has music (board: "BAR (MUSIC) 031 | 2 | 120"); hide it when there is none.
- Take the fidelity shot with the mixer drawer OPEN (it was collapsed) and recompose video-advanced.png as app-left/board-right.
