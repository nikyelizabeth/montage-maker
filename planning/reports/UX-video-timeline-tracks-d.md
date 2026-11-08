# UX-video-timeline-tracks-d
Agent: claude
Result: done

## What
- cp1: the open Mixer drawer takes its height from the preview, not the timeline (AdvancedView `DRAWER_EXTRA`, view-only; saved layout unchanged) and is capped (`.mixer-drawer` max-height clamp(96px,16vh,150px)). Shot at 1440x900 with the drawer open now shows Backgrounds, a Panel row with filmstrip, Music, Overlays and Text rows.
- cp2: TEXT_H 16 -> 22 (single constant used by draw, scroll and hit tests: textPointerDown, ovPointerDown, bottomLayout).
- cp3: time ruler: baseline, minor ticks, tall major ticks, mono labels. Playhead flag head unchanged (already the shared Playhead).
- Files: src/renderer/src/components/TimelineView.tsx, AdvancedView.tsx, src/renderer/src/styles.css.

## Checks
- typecheck ok; timelineView+timelineLayout 29/29; full npm test: tests 2859, pass 2858, fail 0; build ok.
- Shot (harness ux-video-fidelity-shot.mjs, drawer open): planning/reports/fidelity/video-advanced-app.png (+ -light, -hc).

## Notes
- Side-by-side recompose (video-advanced.png) and SIGNOFF row not produced this session: manager to compare video-advanced-app.png with TimelineElementsV1 and sign off. Lock/FX, Select/Trim, BAR|BEAT|TICK remain MISSING per manager decisions.
