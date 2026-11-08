# Task

## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (UX-combined-unified-timeline-c cp3)
Done: cp3 (height 560 want, music band 58%, Takes collapsible `<details>`); typecheck ok, build ok
Next action: follow-up 3444e4c (playhead unification + label style + fidelity recompose)
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Id: UX-combined-unified-timeline-c
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-combined-unified-timeline-b
Owns: Combined Studio timeline (TimelineView combined mode, Arrangement linked mode, CombinedMusicLanes, App.tsx combined-timeline block) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
Checkpoint 1 of -b is done (commit 1904d4b5: video canvas ruler hidden when `linkAxis`, `rulerH = 0`; harness "one ruler in Combined" PASS, screenshot confirms). Remaining from -b:

## Checkpoints (each: commit, harness shot 1440x900 of combined-fixture-app.png)
2. One lane stack: the video/overlay/text lanes (canvas, TimelineView LABEL_W labels) use the same 200 px header style as the music lane headers (TRACK_BAND_W colour band, name, M/S), and the Playhead is one element spanning both groups. Done when a harness DOM/geometry check finds the video label width equal to the `.arr-track-header` width and one playhead element.
3. Height: Combined lets the timeline pane grow (song lanes 164 px at 1440x900; currently Kick/Snare cut off); the take-lanes panel moves under a collapsible "Takes" header instead of below the scroll.
4. Recompose reports/fidelity/combined.png, tick the region in FIDELITY-GATE.md, typecheck, full npm test, build.

## Manager decisions already made
- Controls from the second toolbar stay reachable (ruler corner), never removed.
- Lyrics / Multicam / Pulse lanes stay hidden (MISSING; no backing feature).
- Markers/sections on the video canvas are not drawn in Combined (the arr ruler's SONG SECTIONS row replaces them); vertical marker lines still draw.
- Read big files by Grep + offset/limit (TimelineView.tsx, styles.css).
