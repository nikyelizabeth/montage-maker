# Task

Status: queued
Model: opus
Agents: claude-opus
Id: 3D-cpu-renderer
Release: 1.8.4b
Lane: A
Size: large
Depends: 3D-scene-model
Owns: src/shared/scene3d/raster/ (new, pure TS, worker-safe), src/renderer/src/preview/scene3dWorker.ts (new), test/scene3dRaster*.test.ts, test fixtures under test/fixtures/scene3d/ (generated, no binaries from the net)
Must-not-touch: stable checkout/data, filtergl.ts/compositor.ts except a documented hook, main process
Tests: typecheck; `test/scene3dRaster.test.ts` (perspective projection exact points, z-buffer ordering, alpha blending order, near/far clipping, texture sampling filters, determinism: same input gives byte-identical output on repeated runs)
Output: commit sha
Patent: none known

## Goal
Deterministic CPU reference renderer (also the no-GPU fallback and the parity oracle): perspective + orthographic camera, textured quads and triangle meshes, z-buffer, back-face culling, depth-sorted transparency, bilinear/mipmapped sampling, runs in a worker (never blocks the UI or the audio thread), memory-bounded (tiles above the budget), protected frames stay in memory.

## Numbered checkpoints
1. Core rasteriser. Done when analytic scenes (unit square at known z) match expected pixels exactly in tests.
2. Transparency + sampling. Done when ordered-blend and sampling tests pass and output is deterministic across 3 runs.
3. Worker + budget. Done when a 1920x1080 frame renders in a worker with a measured time recorded in the report and a tile path covers a 4096x4096 frame under the memory budget.
4. Cancel/lock. Done when cancelling mid-frame frees buffers and leaves no state (test).

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-cpu-renderer ... (Claude)"; update STATE before commit/stop.
