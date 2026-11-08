## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (checkpoint 1 commit)
Done: checkpoint 1 (video canvas ruler hidden in Combined via linkAxis; harness 'one ruler in Combined' PASS)
Next action: checkpoint 2 (video lane headers to the 200 px music header style, one playhead), then 3 (height, Takes header), then 4 (recompose, FIDELITY-GATE, full npm test + build)
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-combined-unified-timeline-b
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-combined-unified-timeline
Owns: Combined Studio timeline (TimelineView combined mode, Arrangement linked mode, CombinedMusicLanes, App.tsx combined-timeline block) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
UX-combined-unified-timeline removed the music band's second toolbar and second overview (controls now sit in the ruler header corner; the video OverviewStrip is the only overview) and fixed the band collapsing to 0 px when take lanes exist. Still FAIL vs CombinedV5.png / CombinedV3.png:

## Checkpoints (each: commit, harness shot 1440x900 of combined-fixture-app.png)
1. One ruler: in Combined hide the video timeline's time ruler; the bar ruler (arr-ruler) + SONG SECTIONS row sit directly under the shared overview. Done when the harness DOM check finds exactly one `[data-testid="arr-ruler"]` and no video ruler inside `.combined-video`.
2. One lane stack: video/overlay/text lanes (V3 Titles, V2 B-roll, V1 Main) use the same 200 px header style as music lanes; Playhead is one element spanning both groups. Done when header widths match in the DOM check.
3. Height: Combined lets the timeline pane grow (the song lanes are 164 px tall at 1440x900); take lanes panel moves under a collapsible "Takes" header instead of below the scroll.
4. Recompose reports/fidelity/combined.png, tick the region in FIDELITY-GATE.md, typecheck, full npm test, build.

## Manager decisions already made
- Controls from the second toolbar stay reachable (ruler corner), never removed.
- Lyrics / Multicam / Pulse lanes stay hidden (MISSING; no backing feature).
