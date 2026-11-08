## STATE (updated 2026-11-08 by Claude)
Last commit: (cp1 commit below) 1.6.8 UX: Combined playhead link
Done: cp1 (store/combinedPlayheadLink.ts, wired in TimelineView.seek + Arrangement scrub; test/combinedPlayheadLink.test.ts 3 pass; typecheck ok)
Next action: cp2 one Playhead overlay in .combined-timeline from useCombinedAxis; remove the two inner ones when linked.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-combined-unified-timeline-d
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-combined-unified-timeline-c
Owns: Combined Studio timeline (TimelineView combined mode, Arrangement linked mode, CombinedMusicLanes, store/musicTransport link, App.tsx combined-timeline block) + styles.css
Must-not-touch: native/ audio callback code, export pipeline, project data format

## Why
-c delivered the height and the collapsible "Takes" fold. Not done: one Playhead element spanning video and song lanes. Finding: the video playhead (TimelineView `playhead` ref, `timeline-playhead`) and the music playhead (`musicTransport` samples, `arr-playhead`) are separate clocks in the renderer; nothing syncs them. One element is only truthful once they share a position.

## Checkpoints
1. Decide and implement a one-way link in Combined only: the project playhead (seconds) drives `setMusicPlayhead`/`locateMusic` and the reverse for music scrub, behind `linkAxis`, no audio-thread/IPC change. Done when a unit test shows both playheads equal after a scrub from either side.
2. Render ONE `Playhead` overlay in `.combined-timeline` positioned from `useCombinedAxis` (headerW + time*pps - scrollX) spanning both groups; remove the two inner ones in linked mode. Done when a harness check finds one `.ph` in `[data-testid=combined-timeline]` and video label width equals the music `.arr-head` width (both use `clampLabelW(tv.labelW)`).
3. Video label cells use the music header style (TRACK_BAND_W colour band, name, M/S). Done when the harness shot matches Combined.png.
4. Recompose reports/fidelity/combined.png, tick the region in FIDELITY-GATE.md, typecheck, full npm test, build.

## Manager decisions already made
- Controls in the ruler corner stay; Lyrics/Multicam/Pulse stay hidden.
- Read big files by Grep + offset/limit.
