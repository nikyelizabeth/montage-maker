# UX-combined-unified-timeline-b
Agent: Claude
Result: partial

Done: checkpoint 1. In Combined (`linkAxis`) TimelineView no longer draws its canvas ruler or section strip (`rulerH = 0`, `secH = 0`, tick/baseline drawing guarded), so the bar ruler (`arr-ruler`) with SONG SECTIONS sits directly under the shared overview. Commit 1904d4b5.

Evidence: `npm run typecheck` clean; `npm run build` ok; harness `ux-combined-fidelity-shot.mjs`: 5 PASS including "one ruler in Combined {arrRulers:1, videoRulerDom:0}". Note the video ruler is a canvas, so that DOM count is weak; the screenshot (reports/fidelity/combined-fixture-app.png) confirms no video ruler. Full `npm test` not run (last checkpoint not reached).

Not done: checkpoints 2 (one lane stack, one playhead), 3 (height, Takes header), 4 (recompose, gate, full tests). Moved to planning/queue/3444e4b-UX-combined-unified-timeline-c.md.
