## STATE (updated 2026-11-07 by claude)
Last commit: (CP4 commit, see git log) 1.6.8 UX: shared LoopRange/InOutFlag/MarkerPin/TrimHandle/HoverLine + OverviewStrip Follow/Zoom
Done: CP3, CP4 components+tests (ui/TimelineElements.tsx, test/timelineElements.test.tsx 7/7; typecheck ok). Components exist and are exported from ui/index.ts but are NOT yet mounted in Arrangement/TransportBar/TimelineView.
Next action: CP4b mount them (loop band, In/Out flags, markers, trim handle on selected clip, hover line, Follow/Zoom on OverviewStrip callers), then CP5 (qa:ui shots, side-by-side, help page), CP6 full test+build.
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Id: UX-timeline-playhead-elements-d
Release: 1.6.8
Lane: A
Size: large
Depends: UX-timeline-playhead-elements-c (CP2 done, commit 83897deb)
Owns: src/renderer/src/ui/ (Playhead, TimelineRuler, LoopRange, MarkerPin, TrimHandle, OverviewStrip), Music Arrangement, TransportBar, video timeline (components/TimelineView.tsx), Combined timeline, KeyframeLane, SplitView
Must-not-touch: native/ audio callback code, export pipeline behaviour, project data format

## Goal
Finish TimelineElementsV1: wire the finished usePlayheadScrub hook (CP3 done, commit 148f4e81, test/playheadScrub.test.tsx) into TransportBar, Arrangement and TimelineView rulers, then checkpoints 4-6 of UX-timeline-playhead-elements-c.

## Manager decisions (already made)
- TimelineView.tsx now renders the playhead as DOM `<Playhead>` inside `.tl-ph-host`, moved by `placePlayhead()` in the draw loop (no per-frame React state). The Combined timeline is the same component.
- Logic stays in ui/timelineLogic.ts (pure, tested). Music Arrangement already uses PlayheadMark.
- CRLF note: TimelineView.tsx is CRLF; multi-line Edit fails. Use a temporary package.json script running a node CRLF-safe replace script, and remove it afterwards (Bash rm is refused: overwrite leftovers, never commit them).

## Checkpoints
3. Wire `usePlayheadScrub` into the three rulers (Music Arrangement, TransportBar, TimelineView incl. Combined). Done when: grep shows each ruler uses the hook and uiReachability + playheadScrub pass.
4. LoopRange, In/Out flags, MarkerPin, selected-clip TrimHandle + trim bubble, hover scrub line, OverviewStrip Follow/Zoom. Done when: each has a unit/DOM test.
5. qa:ui shots of the six states in Music, Video, Combined; side-by-side PNG planning/reports/fidelity/timeline-elements-side-by-side.png; PASS/MISSING checklist in the report; help page + screenshots (HD-1/2).
6. Full `npm test` and `npm run build` once before the last commit.
