# UX-combined-unified-timeline-c
Agent: Claude
Result: partial

## Done
- cp3: Combined timeline height: `COMBINED_WANT_HEIGHT` 440 -> 560, `.combined-video` 42% / `.combined-music` 58%; `TakeLanesPanel` is now a collapsible `<details open>` with a "Takes" summary (ArrangementLanes.tsx, styles.css). `npm run typecheck` ok, `npm run build` ok (output seen).
- Not verified in the harness: no 1440x900 screenshot taken this session, so "Kick/Snare no longer cut off" is unproven.

## Not done
- cp2 one Playhead: Codex decision: not merged. The video playhead and the music transport playhead are separate clocks with no sync in the renderer; a single element would misreport one of them. Needs a one-way link first (follow-up 3444e4c). Label width: both bands already use `clampLabelW(tv.labelW)`; the colour-band header style for video labels is not done.
- cp4: fidelity recompose, full npm test not run.

## Follow-up
planning/queue/3444e4c-UX-combined-unified-playhead.md
