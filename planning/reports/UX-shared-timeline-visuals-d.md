# UX-shared-timeline-visuals-d
Agent: Claude (Sonnet 5.5)
Result: done

## What
- cp1 DPI check: new `planning/app/checks/ux-timeline-dpi.mjs`. Emulates a 2560x1440 physical screen at 100/125/150/200 % (CSS viewport 2560/S x 1440/S, devicePixelRatio S) and measures the Video and Music studios. Run after `npm run build` (built OK) with `planning/hw.ps1 check planning/app/checks/ux-timeline-dpi.mjs`: **9/9 passed**.
- Findings (identical at every scale, in CSS px):
  - Music: smallest text 11 px (`.arr-track-name`), `.arr-head` 12 px; clip 49 px tall, lane 55 px, head/ruler marks 17 px.
  - Video: the timeline is a `<canvas>` (TimelineView.tsx), so there are no clip DOM nodes. Canvas backing ratio equals devicePixelRatio at every scale (1 / 1.25 / 1.5 / 2: sharp). Drawn text sizes from source: clip/row 10-11 px, smallest 9 px ("+N hidden" badge at line 826, marker names at line 985). Heights from shared/timelineLayout: ROW_H_MIN 8 (user-resizable), GROUP_HEADER_H 16, RULER_H 18. DOM toolbar text 12 px, buttons 20.4 px tall.
  - Nothing under 9 px, so no token or CSS change was needed (styles.css untouched).
- Screenshots: `planning/app/shots/ux-tl-dpi-{video,music}-{100,125,150,200}.png`; results `planning/app/shots/ux-tl-dpi-results.json`.
- cp2 mockup: no mockup image exists in planning/ or docs/ (only unrelated roadmap draft .md files). **needs owner: mockup file** (add it, then compare against `ux-tl-{video,music}-1440-{dark,light}.png`). Skipped per the task.
- cp3: help page `docs/help/timeline/README.md` "Not covered yet" section updated with the DPI results and the missing mockup.

## Follow-ups
- Mockup comparison once the owner supplies the file (not queued: nothing to do without it).

## Deviations
- The Video studio's timeline is canvas-drawn, so "clip text font size / min clip height" for Video come from source constants plus the measured canvas backing ratio, not from computed DOM styles.
- `planning/CODEX-LOG.md` and `planning/CODEX-TASK.md` were already modified on entry; I added only my log line / status there and did not commit those two files.
