# UX-timeline-states-composite

Agent: claude (Haiku 5.5)
Result: done
Lane: A (develop, montage-maker-dev)
Depends: UX-timeline-states-video-combined (partial, leftovers handed to this task)

## What
- CP1: `planning/app/checks/ux-timeline-states-video-combined.mjs` now holds the playhead head with the real mouse (CDP, mouse down + 3 moves) on Video and on Combined and shoots while still down. The check asserts `.ph-bubble` text is present.
- CP2: the same check composes `planning/reports/fidelity/timeline-elements-side-by-side.png` (board `planning/designs/concept/TimelineElementsV1.png` left at 900 px; Music, Video, Combined shots stacked right at 560 px) using the same app-window compose pattern as `ux-video-sidebyside.mjs`.
- Gate: `planning/roadmap/FIDELITY-GATE.md`, Timeline elements section: added an evidence line. **Boxes were not ticked** (see Deviations).

## Touched modules
- planning/app/checks (harness only). No src/, no timeline/project model, no native/, no export.

## Acceptance evidence

Harness (`planning/hw.ps1 check planning/app/checks/ux-timeline-states-video-combined.mjs`), real output:
```
PASS  music loop set in Music Studio  {"toMusic":true,"ruler":true}
PASS  Video: marker pins, loop band, In/Out flags, trim grips on the selected clip  {"pins":3,"trims":2,"loop":1,"flags":2}
PASS  Video: playhead drag shows the drag bubble  {"vBub":"001 | 4 | 215 · 00:01.725"}
PASS  switched to Combined  {"sw":true}
PASS  Combined: pins, loop band, In/Out flags, selected clip grips  {"pins":3,"trims":2,"loop":1,"flags":2,"musicPins":0}
PASS  Combined: playhead drag shows the drag bubble  {"cBub":"001 | 4 | 416 · 00:01.933"}

6/6 passed
PASS  side-by-side written  "planning/reports/fidelity/timeline-elements-side-by-side.png"
```
- Shots: `planning/app/shots/ux-tl-vc-video-dragging.png` (bubble visible under the head, read back and confirmed), `ux-tl-vc-combined-dragging.png`, `ux-tl-vc-video.png`, `ux-tl-vc-combined.png`, `ux-tl-vc-results.json`.
- Side-by-side: `planning/reports/fidelity/timeline-elements-side-by-side.png` (read back: board left, Music/Video/Combined right).

Checks:
- `npm run typecheck`: `tsc --noEmit` exited with no errors.
- `npm test` (full, once before the last commit):
```
ℹ tests 2874
ℹ pass 2873
ℹ fail 0
ℹ cancelled 0
ℹ skipped 1
```
- `npm run build`: `✓ built in 383ms` (main), `✓ built in 18ms` (preload), `✓ built in 588ms` (renderer). Two pre-existing INEFFECTIVE_DYNAMIC_IMPORT warnings (storage.ts, animatedWebp.ts) were printed; not touched here.

## Deviations
- **Gate boxes not ticked.** The task says tick the Timeline elements section. This task's evidence covers the drag bubble (Video and Combined), marker pins, loop band, In/Out flags and trim grips. It does not cover snap line/tag and Alt, scrub moving audio and video together, the trim bubble, the overview strip, high contrast / reduced motion, or double-click loop. Ticking the section would claim those. I added an evidence line under the section listing what is and is not covered; the boxes stay open for manager sign-off.

## Follow-ups
- None queued. The remaining gate items above need their own shots (overview strip, high contrast / reduced motion, scrub audio+video, snap/Alt) and belong to the gate/manager sign-off, not this task.

## Commits
- See `git log` for the commit on develop with subject starting `1.6.8 UX: UX-timeline-states-composite`.
