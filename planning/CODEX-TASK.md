## STATE (updated 2026-11-21 by Claude)
Last commit: (this commit) FIX-REVIEW-1.6.22-ml-export: polygon/Bezier masks exported via drawn PNG + alphamerge
Done: checkpoint 1 (polygon/Bezier on clip, overlay, adjustment, panel); checkpoint 2 partial (keyframed notice kept and tested; help + docs:map done)
Next action: run 0900z1c-FIX-REVIEW-1.6.22-ml-keyframed (keyframed values, rounded-panel masks).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-REVIEW-1.6.22-ml-export
Release: 1.6.22
Lane: A
Model: sonnet
Agents: claude
Size: medium
Depends: FIX-REVIEW-1.6.22-ml
Owns: src/main/render.ts, src/main/overlays.ts, src/main/sceneGraph.ts, src/shared/montage/maskOps.ts, test/masks.test.ts, docs/help/video/masks.md, planning/reports/FIX-REVIEW-1.6.22-ml-export.md
Must-not-touch: stable checkout/data; runner/release scripts; GPU compositor
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/masks.test.ts test/lumaKey.test.ts test/blendOps.test.ts test/layers.test.ts
Patent: none

# Goal
Replace the interim notice (shipped in FIX-REVIEW-1.6.22-ml) with real export of polygon/Bezier masks and keyframed rect/ellipse mask values, so preview and export agree.

# Manager decisions (already made)
- Polygon/Bezier: write `drawMaskGray` output (geometry only, never media) to a temp PNG in the render work dir and apply with `alphamerge` in the three builders (clip segment `render.ts`, overlay/adjustment `overlays.ts`, panel `sceneGraph.ts`).
- Keyframed masks: per-segment static masks only if sampling is exact; otherwise keep the notice (`MASK_EXPORT_NOTICE_KEYFRAMED`).
- Remove each notice only when its case is truly exported; the notice helpers stay for any remaining gap.

# Checkpoints
1. Done when: a filter-plan test shows a polygon mask on a clip, an overlay and an adjustment layer yields an alphamerge step (not `''`) and no shape notice.
2. Done when: a keyframed-mask test proves sampling or that the notice remains; typecheck + listed tests pass; docs/help masks page updated; `npm run docs:map` run.
