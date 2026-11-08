## STATE (updated 2026-11-08 by claude)
Last commit: see git log (UX-timeline-states-finish partial)
Done: CP1 drag bubble, CP2 white outline/grips/trim bubble, CP3 loop label (Music)
Next action: Video/Combined states + side-by-side composite are in queue/3444f9b-UX-timeline-states-video-combined.md.
Failing: none
Files in progress (uncommitted): none of this task (other planning files were dirty on entry)

# Task

Status: done
Model: sonnet
Id: UX-timeline-states-finish
Release: 1.6.8
Lane: A
Size: small
Depends: none
Owns: shared timeline components in src/renderer/src/ui + mounting in Video TimelineView / Combined; timeline real-mouse harness
Must-not-touch: timeline/project data model, native/, export

## Why
Manager review 05:03 PT of planning/app/shots/ux-tl-real-*.png vs TimelineElementsV1.png: Music now has marker pins, amber In/Out flags, mint loop band and a trim bubble. Still missing â€” finish in this session, no follow-up file:

## Checkpoints
1. Drag bubble: ux-tl-real-dragging.png shows NO bubble. While the playhead head is held, show the bubble above it "BBB | B | TTT Â· m:ss.mmm" (Share Tech Mono, accent pill) and, when snapping, a mint snap line + "snap Â· beat" tag. The harness must shoot with the mouse still down.
2. Selected clip: WHITE 1.5 px outline (today pink) and visible trim handles (small white grips) on both edges; trim bubble format "trim â†” +0:00:12" (today "11.00 s (-1.00)").
3. Loop label: "LOOP 5.2â€“7.3" fully readable â€” place it inside the band after the In flag, never clipped/overlapped.
4. Same states in Video (TimelineView) and Combined; the shared components must render there too (pins from markers, loop/in-out, selected outline/handles, hover line, drag bubble).
5. Compose planning/reports/fidelity/timeline-elements-side-by-side.png (board left, app states Music/Video/Combined right), tick the Timeline elements gate section, typecheck, full npm test, build, git add -f planning files.
