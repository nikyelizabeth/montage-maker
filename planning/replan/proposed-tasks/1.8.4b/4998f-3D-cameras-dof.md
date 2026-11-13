# Task

Status: queued
Model: opus
Agents: claude-opus
Id: 3D-cameras-dof
Release: 1.8.4b
Lane: A
Size: medium
Depends: 3D-gpu-renderer
Owns: src/shared/scene3d/camera.ts (new), src/shared/scene3d/raster/dof.ts (new), src/renderer/src/preview/scene3dgl.ts (DOF pass), test/scene3dCamera*.test.ts
Must-not-touch: stable checkout/data, flat compositing
Tests: typecheck; `test/scene3dCamera.test.ts` (focal length/sensor to FOV, focus distance, circle-of-confusion formula, camera cut selection by layer order/time, animated camera path at fixed times); parity CPU vs GPU for a DOF fixture within tolerance
Output: commit sha
Patent: none known

## Goal
Cameras: lens focal length + film size (and direct FOV), near/far, orthographic option, depth of field (focus distance, aperture/f-stop, bokeh blur via circle of confusion; GPU gather pass + CPU reference), camera animation through the shared keyframes (position, point of interest, zoom, focus), multiple cameras with the active one chosen by timeline order like layer-based cameras, default comp camera when none exists.

## Numbered checkpoints
1. Camera maths. Done when focal-length/FOV/CoC tests pass with analytic values.
2. DOF. Done when a fixture with three depth planes shows the expected blur ordering and CPU/GPU agree within tolerance.
3. Animation + cuts. Done when an animated dolly and a camera cut render the expected frames at fixed times.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-cameras-dof ... (Claude)"; update STATE before commit/stop.
