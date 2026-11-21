# FIX-REVIEW-1.6.22-ml-keyframed-export

Agent: Claude
Result: partial (clip masks done; panel and layer keyframed masks follow in 0900z1e)

## What
- `sampleMasksAt` (maskOps.ts) is now the one sampler of a clip's mask keys; the preview (`primaryMaskFx`) and the export both call it.
- `ensureMaskSequence` (maskPng.ts) writes one gray PNG per output frame (`maskseq_<hash>/mask_%05d.png`), drawing identical frames once and copying them.
- `ffDrawnMaskSteps(..., seqFps)` reads that sequence via `movie=...:f=image2:format_opts=framerate=F`; render.ts routes any clip whose masks have keyframes through it (also rect/ellipse), adding `fps=F` first.
- Segment cache key includes the mask keys (`maskkf:`), so an edited animation never reuses an old segment.
- Notice: clips no longer raise `MASK_EXPORT_NOTICE_KEYFRAMED` (export warning and Clip Inspector); text now names panels and layers, which still hold the first-frame values. Help page updated; `npm run docs:map` run.

## Tests (actual output)
- `npm run typecheck`: clean.
- `test/masks.test.ts`: 22 tests, 22 pass, 0 fail (includes the three-frame compare: frames 0, 5, 10 equal `drawMaskGray(sampleMasksAt)`, and the real-FFmpeg smoke: window left at frame 0, right at the last frame).
- `test/lumaKey.test.ts test/blendOps.test.ts test/layers.test.ts test/panelEdges.test.ts`: 38 pass, 0 fail.
- Full `npm test` not run (the last task of the stage still owes it; QA-1.6.22 runs it).

## Deviations / decisions
- Notice not removed outright: panel and layer keyframed masks are still held, so removing it would be untruthful. Follow-up `planning/queue/0900z1e-FIX-REVIEW-1.6.22-ml-keyframed-panel.md` finishes them and removes it.
- Used `movie=` with the image sequence instead of an extra `-i` input, so input indexes (show-through slices) are unaffected.
- Not run in the in-app harness (the unit and real-FFmpeg tests cover it).
