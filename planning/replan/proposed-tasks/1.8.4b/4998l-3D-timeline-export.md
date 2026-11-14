# Task

Status: queued
Model: opus
Agents: claude-opus
Id: 3D-timeline-export
Release: 1.8.4b
Lane: A
Size: large
Depends: 3D-motion-blur; 3D-import-gltf
Owns: src/main/render.ts (documented generated-layer hook only), src/main/ (3D frame feed job), src/shared/scene3d/ (comp-to-timeline glue), src/renderer/src/preview/engine.ts (hook), test/scene3dExport*.test.ts
Must-not-touch: stable checkout/data, encoder choices/defaults, flat export behaviour, encryption internals (use existing protected stream APIs)
Tests: typecheck; `test/scene3dExport.test.ts` (frame feed ordering/count/timestamps for a 3D clip, cancel and lock cleanup, protected project writes no plaintext intermediate); existing export tests unchanged and passing; one in-app check: preview frame vs exported frame for the same time (tolerance quoted)
Output: commit sha, parity numbers
Major: no (UI task 4998m carries the [major] tag)
Patent: none known

## Goal
Render a 3D composition into the video timeline: a 3D comp is a clip/layer whose frames come from the scene renderer (GPU preferred, CPU fallback) with motion blur, cached per frame by content hash (profile-scoped, in memory or encrypted), exported through the existing FFmpeg pipeline via the generated-layer frame feed from the ADR (no second encoder path, no export default change). Real-time preview uses proxy resolution and the preview-quality blur; export uses full quality. Jobs follow the existing job queue (cancel, progress, recovery). Estimate/ETA includes 3D cost.

## Numbered checkpoints
1. Feed. Done when a 3D clip exports a short fixture with the expected frame count and timestamps (test).
2. Cache + jobs. Done when repeated preview scrubs hit the cache (counter test), cancel frees resources and a killed render leaves the project unchanged (test).
3. Protected. Done when a protected-profile export leaves no plaintext intermediate and lock mid-render cancels cleanly (tests quoted).
4. Parity. Done when preview vs export tolerance on the fixture set is in the report and a regression test pins it.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-timeline-export ... (Claude)"; update STATE before commit/stop.
