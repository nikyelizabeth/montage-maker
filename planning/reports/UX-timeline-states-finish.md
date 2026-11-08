# UX-timeline-states-finish
Agent: claude
Result: partial

## Done (Music timeline, CP1-3)
- Drag bubble: `.ph-bubble` was anchored above the head and clipped by the timeline container; now anchored below the head, z-index 30. Shot ux-tl-real-dragging.png shows "004 | 3 | 240 · 00:07.250" with mouse held (harness shoots before release).
- Trim bubble: `trimBubbleText` now `trim ↔ −0:00:01.00` (src/renderer/src/ui/TimelineElements.tsx); test/timelineElements.test.tsx updated. Trim grips widened to a white pill with dark halo; bubble sits inside the clip. Shot ux-tl-real-trimming.png.
- Selected clip outline was already white 1.5 px (styles.css:781).
- LOOP label: moved right of the In flag, opaque pill, en dash ("LOOP 5.2–7.3"), loop band z-index raised above ruler numbers. Shot ux-tl-real-loop-markers.png: fully readable.

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/timelineElements.test.tsx`: 7 pass, 0 fail.
- `npm run build`: ok.
- Harness planning/app/checks/ux-timeline-states.mjs: 7/7 passed.
- Full `npm test` not run this session.

## Not done
- CP4 Video/Combined pins, loop/in-out, selected outline/grips, drag bubble (Video/Combined already mount the shared Playhead/HoverLine).
- CP5 side-by-side composite, gate tick, full npm test.
Follow-up: planning/queue/3444f9b-UX-timeline-states-video-combined.md

Note: git status was not clean on entry (planning files and screenshots modified); only this task's files are committed.
