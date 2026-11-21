## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (FIX-REVIEW-1.6.22-ml-keyframed-panel)
Done: CP1 panel sequence + test, CP2 notice narrowed (layers not animated in preview, left as-is), help, docs:map
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-REVIEW-1.6.22-ml-keyframed-panel
Release: 1.6.22
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: FIX-REVIEW-1.6.22-ml-keyframed-export
Owns: src/main/render.ts, src/main/sceneGraph.ts, src/main/maskPng.ts, src/shared/montage/maskOps.ts, test/masks.test.ts, docs/help/video/masks.md, planning/reports/FIX-REVIEW-1.6.22-ml-keyframed-panel.md
Must-not-touch: stable checkout/data; runner/release scripts; GPU compositor
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/masks.test.ts test/panelEdges.test.ts test/layers.test.ts
Patent: none

# Goal
Clip masks now export animated (`ensureMaskSequence`, `sampleMasksAt`, `ffDrawnMaskSteps(..., seqFps)`). Panel (`ScenePanel.kf` mask keys) and overlay-layer (`layer.kf`) masks are still held at stored values in export; export them per frame too and drop `MASK_EXPORT_NOTICE_KEYFRAMED`.

# Manager decisions (already made)
- Reuse `ensureMaskSequence` for panels in `laneFilesFor` (render.ts, scene-local time, frames = scene frames) and feed the `%05d` pattern + fps through `sceneGraph` `maskFiles` (`ffDrawnMaskSteps` seqFps); layers likewise in `overlays.ts`/layer path.
- When both are done, delete the notice constant, its Inspector line (`MaskFields.tsx`) and `maskExportGaps` keyframed field; update help and run `npm run docs:map`.

# Checkpoints
1. Done when: a keyframed panel mask exports a PNG sequence referenced by the scene graph (unit test) and a real FFmpeg smoke shows frame 0 and the last frame differ.
2. Done when: layer masks likewise, notice removed, help updated, typecheck + listed tests pass, docs:map run.
