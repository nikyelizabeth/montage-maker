# UX-shared-timeline-visuals-b
Agent: Claude
Result: partial (cp2 fidelity table, help page text and DPI sizes moved to UX-shared-timeline-visuals-c)

## Done (commits on develop, see git log)
- Blank-window bug (React #310, `focusSaved` useRef after early returns in App.tsx) fixed in 9de898e1.
- cp1: Video + Music shots at 1280x800 and 1440x900, dark and light (ux-timeline-shots.mjs 6/6); 1440 shots copied to docs/help/timeline/images.
- cp3: clip-text contrast AA on every --track-N fill (8/8).
- cp4: split presets viewer-large / balanced / timeline-large / tall (src/shared/splitPresets.ts, Timeline-header picker); ux-split-presets.mjs 3/3 (211 px vs 465 px timeline at 1440x900). Deviation: stored in the per-mode layout (layout.bottom), not per project.
- Music arrangement no longer covered by the sticky mixer (.mixer max-height 38vh).
- cp5: filmstrips, single posters, skeleton/queue and waveform peaks were already implemented (TimelineView.tsx, shared/timelineVisual.ts). Added the missing frame-time test: 30 rows x 400 clips, worst planning frame under 16 ms at 5 zoom levels (test/timelineVisual.test.ts, 7/7 pass).
- cp6: test/timebaseSync.test.ts 3/3: clip move by N frames = N frame spans on the sample line, frame-rate change keeps a time position within one frame, tempo change moves bars but never video frame samples or the sync offset.
- Fixed styles.css token-coverage failure from earlier checkpoints: `var(--playhead, #ff4d4d)` and `var(--bg-sunken, rgba(...))` (both tokens undefined) now `var(--danger)` and `var(--bg)`; appearance.test.ts 12/12.

## Checks (real output seen)
- `npm run typecheck`: clean.
- `npm run build`: OK.
- timebaseSync 3/3, timelineVisual 7/7, appearance 12/12.
- Full `npm test`: first run had one failure (token coverage, now fixed). Re-run: tests 2637, pass 2636, fail 0 (exit 0).

## Not done
- cp2 mockup artboard comparison, help page text, DPI 100-200 % check: follow-up planning/queue/3435g1b-UX-shared-timeline-visuals-c.md.
