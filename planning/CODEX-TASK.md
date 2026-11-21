## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (FIX-REVIEW-1.6.22-ml-keyframed CP1)
Done: CP1 (rounded panel keeps masks)
Next action: CP2 moved to queue/0900z1d (keyframed mask export)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-REVIEW-1.6.22-ml-keyframed
Release: 1.6.22
Lane: A
Model: sonnet
Agents: claude
Size: medium
Depends: FIX-REVIEW-1.6.22-ml-export
Owns: src/main/render.ts, src/main/segmentGraph.ts, src/main/sceneGraph.ts, src/main/maskPng.ts, src/shared/montage/maskOps.ts, test/masks.test.ts, docs/help/video/masks.md, planning/reports/FIX-REVIEW-1.6.22-ml-keyframed.md
Must-not-touch: stable checkout/data; runner/release scripts; GPU compositor
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/masks.test.ts test/lumaKey.test.ts test/blendOps.test.ts test/layers.test.ts test/panelEdges.test.ts
Patent: none

# Goal
Close the two remaining mask preview/export gaps left after FIX-REVIEW-1.6.22-ml-export: (a) keyframed mask values (`maskX|Y|W|H|Feather|Opacity`) are held at stored values in export; (b) a panel with rounded corners or a border ignores its vector mask in export (the rounded branch in `sceneGraph.ts` only applies the luma key).

# Manager decisions (already made)
- Keyframed masks: export per-frame by splitting a keyframed clip's mask into time slices only if sampling is exact at every frame; otherwise a drawn-PNG sequence (`-framerate F -i mask_%05d.png`, geometry only) merged with the same `ffDrawnMaskSteps` multiply; keep `MASK_EXPORT_NOTICE_KEYFRAMED` until proven by a frame-compare test against `samplePrimaryMask`.
- Rounded/bordered panel: multiply the corner mask with the drawn/geq mask before `alphamerge`; remove no notice for it (none exists) but add a test.

# Checkpoints
1. Done when: a rounded-edge panel with a rect and a polygon mask yields a graph that applies the mask (test on `sceneGraph`), real FFmpeg smoke shows outside pixels transparent.
2. Done when: a keyframed-mask test compares exported mask frames with `samplePrimaryMask` at three frames, the notice is removed only if equal; typecheck + listed tests pass; help page updated; `npm run docs:map` run.
