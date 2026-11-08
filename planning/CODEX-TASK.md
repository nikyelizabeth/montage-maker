## STATE (updated 2026-11-08 by claude)
Last commit: see git log (UX-timeline-states-video-combined)
Done: cp1 Video, cp2 Combined, cp3 harness (pins/loop/flags/grips; drag bubble held-mouse shot not done)
Next action: follow-up queue/3444f9fb-UX-timeline-states-composite.md (drag-bubble shots, side-by-side composite, gate tick)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-timeline-states-video-combined
Release: 1.6.8
Lane: A
Size: small
Depends: UX-timeline-states-finish
Owns: shared timeline components in src/renderer/src/ui + mounting in Video TimelineView / Combined; timeline real-mouse harness
Must-not-touch: timeline/project data model, native/, export

## Why
UX-timeline-states-finish finished Music (drag bubble below the head, white selected outline + wider trim grips, `trim â†” Â±h:mm:ss.cc` bubble, readable LOOP label). Remaining:

## Checkpoints
1. Video (TimelineView, ~line 3991-3994 already mounts Playhead + HoverLine): mount MarkerPin per marker, LoopRange + InOutFlag for the loop/in-out range, selected-clip white outline and TrimHandle grips on both edges. Done when a harness shot of Video shows pins, loop band, flags, selected outline.
2. Combined (CombinedPlayhead.tsx and the video group/song lanes): same elements; selected clip visibly selected. Done when a shot of Combined shows them.
3. Extend planning/app/checks/ux-timeline-states.mjs (or a sibling) to shoot Video and Combined with the mouse still down for the drag bubble.
4. Compose planning/reports/fidelity/timeline-elements-side-by-side.png (board TimelineElementsV1 left, Music/Video/Combined right), tick the Timeline elements gate section, typecheck, full npm test, build, `git add -f` planning files.

## Manager decisions
- Trim bubble format `trim â†” +0:00:01.00` (h:mm:ss.cc) chosen so sub-second trims stay visible.
- Drag bubble moved under the playhead head (top-anchored) because the old above-the-head position was clipped by the timeline container.
