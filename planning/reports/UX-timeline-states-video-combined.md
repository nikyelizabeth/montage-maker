# UX-timeline-states-video-combined
Agent: claude
Result: partial (follow-up queue/3444f9fb-UX-timeline-states-composite.md)

## What
Shared timeline elements are now mounted on the Video timeline and Combined (same TimelineView, one overlay `.tl-states-layer`, pointer-events none so canvas hit-testing is unchanged):
- `MarkerPin` per marker (canvas now draws only range bars and the marker being dragged; overlay dims while a marker drags).
- `LoopRange` + `InOutFlag` from the shared music loop (Video-only has no loop/In-Out data model, so nothing shows when no loop is set; noted as decision).
- `TrimHandle` grips on both edges of selected clips (editable only). Selected white outline already existed on the canvas.
Files: src/renderer/src/components/TimelineView.tsx, src/renderer/src/styles.css, planning/app/checks/ux-timeline-states-video-combined.mjs (new).

## Checks
- `npm run typecheck` ok. `npm run build` ok.
- `npm test`: tests 2874, pass 2873, fail 0, skipped 1.
- Harness (real CDP mouse/keys, hw.ps1): 4/4 PASS: music loop set; Video pins 3, trims 2, loop 1, flags 2; Combined pins 3, trims 2, loop 1, flags 2.
- Shots: planning/app/shots/ux-tl-vc-video.png, ux-tl-vc-combined.png (Combined clearly shows pins, loop band, In/Out flags, selected clip grips; in the Video shot the loop sits beyond the visible range at that zoom: not visually confirmed there).

## Not done
- Checkpoint 3 drag bubble with mouse down on Video/Combined; checkpoint 4 side-by-side composite + gate tick -> follow-up file.
