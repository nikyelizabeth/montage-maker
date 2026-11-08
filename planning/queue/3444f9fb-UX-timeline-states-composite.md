# Task

Status: queued
Model: haiku
Id: UX-timeline-states-composite
Release: 1.6.8
Lane: A
Size: small
Depends: UX-timeline-states-video-combined
Owns: planning/app/checks/ux-timeline-states-video-combined.mjs, planning/reports/fidelity/, docs gate checklist
Must-not-touch: src/, timeline/project data model, native/, export

## Why
UX-timeline-states-video-combined mounted the shared elements on Video and Combined (shots planning/app/shots/ux-tl-vc-video.png, ux-tl-vc-combined.png). Left over:

## Checkpoints
1. Video and Combined drag-bubble shots with the mouse still down on the playhead head (extend ux-timeline-states-video-combined.mjs). Done when ux-tl-vc-video-dragging.png / ux-tl-vc-combined-dragging.png show `.ph-bubble`.
2. Compose planning/reports/fidelity/timeline-elements-side-by-side.png (board TimelineElementsV1 left; Music, Video, Combined shots right) with the existing compose tooling, tick the Timeline elements gate section in planning/roadmap/FIDELITY-GATE.md, `git add -f` the files. Done when the PNG exists and the gate box is ticked.

## Manager decisions
- Video-only has no loop/In-Out data model, so the loop band and flags show the shared music loop (musicTransport) in Video and Combined; none appears when no loop is set.
- Resting markers are drawn as shared MarkerPin DOM overlay; the canvas keeps range bars and the marker being dragged.
