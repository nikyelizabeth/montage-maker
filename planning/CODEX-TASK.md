## STATE (updated 2026-11-07 by claude)
Last commit: see git log (CP3 commit "timeline elements CP3")
Done: CP1, CP2, CP3 (ui/usePlayheadScrub.ts hook: head drag, rulerSeek, snapTime/Alt, bubble, snap tag, dblclick loopAround, nudge keys; test/playheadScrub.test.tsx 4/4). Hook is exported from ui/index but not yet wired into TransportBar/TimelineView/Arrangement.
Next action (follow-up queue file 3444f9a-UX-timeline-playhead-elements-d.md, now starts at CP4): wire usePlayheadScrub into TransportBar/Arrangement/TimelineView rulers, then CP4 LoopRange/In-Out/MarkerPin/TrimHandle/OverviewStrip with DOM tests.
Failing: none (typecheck ok, playheadScrub 4/4)
Files in progress (uncommitted): none. Untracked leftovers planning/tmp-edit.cjs + planning/tmp-edits.json (Bash rm is refused; delete them, do not commit). Multi-line edits of CRLF TimelineView.tsx: use a temporary package.json script running a node CRLF-safe replace script.

Status: ready
Model: sonnet
Id: UX-timeline-playhead-elements-c
Release: 1.6.8
Lane: A
Size: large
Depends: UX-timeline-playhead-elements-b (CP1 done: dead .split-playhead CSS removed, commit 8aa5560e)
Owns: src/renderer/src/ui/ (Playhead, TimelineRuler, LoopRange, MarkerPin, TrimHandle, OverviewStrip), Music Arrangement, TransportBar, video timeline (components/TimelineView.tsx), Combined timeline, KeyframeLane, SplitView
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

## Goal
Finish TimelineElementsV1 (checkpoints 2-6 of UX-timeline-playhead-elements-b).

## Manager decisions (already made)
- Playhead lives in ui/Playhead.tsx, logic in ui/timelineLogic.ts (pure, tested); keyframe lanes and split view use the line only (`noHead`).
- TimelineView.tsx draws the playhead on a canvas (line ~1248, `X(playhead.current)`; a ref updated at ~1680). Decision: keep canvas drawing for the clip area, but render the flag head and line as a DOM `<Playhead>` overlay positioned from the same ref via the existing rAF loop (no per-frame React state). Do not change the transport clock.
- CRLF note: multi-line Edit of CRLF files fails; use a temporary package.json script running `node -e` and remove it afterwards.

## Checkpoints
2. Video timeline and Combined timeline use `<Playhead>` as above. Done when: no per-view playhead CSS remains (grep) and uiReachability passes.
3. Head drag: `onScrubStart` pointer capture, `rulerSeek`, `snapTime` (Alt disables), `bubbleText`, snap tag; ruler double-click `loopAround`; Home/End/Left/Right/Shift via `nudgeTime`. Done when: a component test drives these and passes.
4. LoopRange, In/Out flags, MarkerPin, selected-clip TrimHandle + trim bubble, hover scrub line, OverviewStrip Follow/Zoom. Done when: each has a unit/DOM test.
5. qa:ui shots of the six states in Music, Video, Combined; side-by-side PNG planning/reports/fidelity/timeline-elements-side-by-side.png; PASS/MISSING checklist in the report; help page + screenshots (HD-1/2).
6. Full `npm test` and `npm run build` once before the last commit.
