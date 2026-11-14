# Task

Status: queued
Model: opus
Agents: claude-opus
Id: 3D-gpu-renderer
Release: 1.8.4b
Lane: A
Size: large
Depends: 3D-cpu-renderer; manager approval of the 3D-design-adr gate brief recorded
Owns: src/renderer/src/preview/scene3dgl.ts (new), src/renderer/src/preview/compositor.ts (documented hook only), src/shared/vor/registry.ts (3D operation entries), test/scene3dgl*.test.ts
Must-not-touch: stable checkout/data, flat compositing behaviour, main process
Tests: typecheck; unit tests for capability query, fallback selection and shader source validity; parity harness check (one in-app check: CPU vs GPU on three fixture scenes within the ADR tolerances)
Output: commit sha, parity numbers in the report
Patent: none known

## Goal
WebGL2 renderer implementing the same scene description as the CPU renderer: textured quads and meshes, depth buffer, camera, blending, texture size limits via capability query, device-loss recovery, automatic fallback to the CPU renderer, flag `compositing3d` off by default. Same colour handling as the flat path (colour policy). Protected frames: render targets cleared on lock and on device loss; never read back to disk.

## Numbered checkpoints
1. Renderer. Done when fixture scenes render and match the CPU oracle within the ADR tolerance (numbers in the report).
2. Fallback. Done when a forced context loss and a "no WebGL2" run both switch to the CPU renderer with no visible error and a test proves the selection logic.
3. Hook. Done when a 3D comp appears as one layer in the existing compositor and flat-only projects take the identical old code path (existing compositor tests unchanged and passing).
4. Budget. Done when GPU memory/frame time are recorded for 1080p and 4K in the report.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-gpu-renderer ... (Claude)"; update STATE before commit/stop.
