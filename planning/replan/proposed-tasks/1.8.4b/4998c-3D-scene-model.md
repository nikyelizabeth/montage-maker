# Task

Status: queued
Model: opus
Agents: claude-opus
Id: 3D-scene-model
Release: 1.8.4b
Lane: A
Size: medium
Depends: 3D-design-adr
Owns: src/shared/scene3d/ (new: types, transform math, scene evaluation at time t, validation, limits), test/scene3d*.test.ts, src/shared/montage/model.ts (optional additive fields only), docs/MAP.md
Must-not-touch: stable checkout/data, preview/export code, storage internals
Tests: typecheck; new `test/scene3d.test.ts` (matrix/quaternion maths, rotation orders, parenting, anchor, evaluation at t with keyframes, validation limits, old-project round trip with unknown fields preserved)
Output: commit sha
Patent: none known

## Goal
Pure, UI-independent scene model per the ADR: 3D transform (position/rotation/scale XYZ, anchor, orientation vs Euler, parenting), per-layer `threeD` flag, scene objects (camera, light, mesh instance), evaluation at time t through the existing animatable-property/keyframe system (no second animation system), bounded counts/depth/sizes, versioned optional fields.

## Numbered checkpoints
1. Types + math. Done when transform composition, inverse, quaternion/Euler conversions and parenting are unit-tested against analytic cases.
2. Evaluation. Done when a keyframed scene evaluated at fixed times produces exact expected matrices and flat (2D) layers are unchanged.
3. Format. Done when a project written without the new fields loads and saves identically and one with the fields round-trips with unknown fields preserved.
4. Limits. Done when oversized/deep/NaN input is rejected with a typed error (fuzz-style test).

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-scene-model ... (Claude)"; update STATE before commit/stop.
