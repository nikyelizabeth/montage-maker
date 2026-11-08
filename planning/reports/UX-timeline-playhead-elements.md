# UX-timeline-playhead-elements
Agent: claude
Result: partial (follow-up: planning/queue/3444bbbbe-UX-timeline-playhead-elements-b.md)

## Done
- New shared `src/renderer/src/ui/Playhead.tsx` (2 px accent line, 6 px glow, z-index 20, 14x16 flag head / 18 px dragging, drag bubble, snap tag, forced-colors + reduced-motion CSS in `ui/ui.css`), exported from `ui/index.ts`.
- New pure `ui/timelineLogic.ts`: `snapTime` (Alt disables), `rulerSeek`, `loopAround`, `nudgeTime`, `bubbleText`.
- Replaced per-view playheads in Music Arrangement, Music TransportBar ruler, KeyframeLane and SplitView; removed `.transport-playhead`, `.arr-playhead`, `.kf-playhead` CSS (testids `arr-playhead`/`transport-playhead` kept).
- Tests: `test/timelineLogic.test.ts` 5/5 pass. `npm run typecheck` clean.

## Not done (queued in the follow-up)
- Video and Combined timelines not located/swapped; drag wiring, double-click loop, keyboard nudges in views; LoopRange/MarkerPin/TrimHandle/OverviewStrip; the six-state shots, side-by-side PNG and help page. Dead `.split-playhead` CSS remains (CRLF block; my sed was refused).
- No in-app harness, full `npm test` or build run this session.

## Fidelity checklist vs TimelineElementsV1
Line/glow/top layer/flag: implemented, unshot (MISSING evidence). Bubble, snap: logic+markup only, not wired. Loop/markers/trim/overview: MISSING.
