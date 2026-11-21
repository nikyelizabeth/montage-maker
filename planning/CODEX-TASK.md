## STATE (updated 2026-11-21 by Claude)
Last commit: (this commit) FIX-REVIEW-1.6.22-ml-keyframed-export clip masks per-frame
Done: CP1, CP2 for clip masks (panel/layer keyframed masks moved to queue 0900z1e)
Next action: none; runner promotes 0900z1e.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-REVIEW-1.6.22-ml-keyframed-export
Release: 1.6.22
Lane: A
Model: sonnet
Agents: claude
Size: medium
Depends: FIX-REVIEW-1.6.22-ml-keyframed
Owns: src/main/render.ts, src/main/segmentGraph.ts, src/main/maskPng.ts, src/main/overlays.ts, src/shared/montage/maskOps.ts, test/masks.test.ts, docs/help/video/masks.md, planning/reports/FIX-REVIEW-1.6.22-ml-keyframed-export.md
Must-not-touch: stable checkout/data; runner/release scripts; GPU compositor
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/masks.test.ts test/lumaKey.test.ts test/blendOps.test.ts test/layers.test.ts test/panelEdges.test.ts
Patent: none

# Goal
Checkpoint 2 of FIX-REVIEW-1.6.22-ml-keyframed: keyframed mask values (`maskX|Y|W|H|Feather|Opacity`) are held at stored values in export; export them per frame.

# Manager decisions (already made)
- Drawn-PNG sequence (`-framerate F -i mask_%05d.png`, geometry only, one PNG per frame from `samplePrimaryMask`) merged with the same `ffDrawnMaskSteps` multiply (replace `movie=` with the sequence input); dedupe identical frames. Keep `MASK_EXPORT_NOTICE_KEYFRAMED` until a frame-compare test shows exported mask frames equal `samplePrimaryMask` at three frames; then remove the notice, update help and `npm run docs:map`.
- Rounded/bordered panels already multiply the mask (done in 0900z1c); no further work there.

# Checkpoints
1. Done when: a keyframed clip mask exports a PNG sequence and the graph references it (unit test), real FFmpeg smoke shows frame 0 and last frame differ as `samplePrimaryMask` says.
2. Done when: three-frame compare test passes, notice removed, help page updated, typecheck + listed tests pass, `npm run docs:map` run.
