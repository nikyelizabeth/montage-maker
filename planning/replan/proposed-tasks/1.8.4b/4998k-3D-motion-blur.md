# Task

Status: queued
Model: opus
Agents: claude-opus
Id: 3D-motion-blur
Release: 1.8.4b
Lane: A
Size: medium
Depends: 3D-cameras-dof
Owns: src/shared/scene3d/motionBlur.ts (new: shutter model, subframe times), both renderers' accumulation passes, test/scene3dMotionBlur*.test.ts
Must-not-touch: stable checkout/data, flat-layer motion blur if 1.6.19 added it (reuse its shutter settings, do not duplicate)
Tests: typecheck; `test/scene3dMotionBlur.test.ts` (shutter angle/phase to subframe times, sample count rules, accumulation weights sum to 1, a moving square leaves the expected streak length); offline vs real-time parity within tolerance
Output: commit sha
Patent: none known

## Goal
Motion blur for 3D layers, cameras and lights: shutter angle and phase, subframe sampling with accumulation (offline: adaptive sample count up to a bound; real-time preview: reduced samples or velocity-based approximation, clearly labelled as preview quality), deterministic sample times so export is repeatable. Settings shared with the project/comp motion blur setting.

## Numbered checkpoints
1. Shutter maths. Done when subframe times/weights tests pass.
2. Accumulation. Done when a moving fixture produces the analytic streak in the CPU renderer and the GPU agrees within tolerance.
3. Preview vs export. Done when the preview approximation is within the documented tolerance of the offline result on two fixtures (numbers in the report).

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-motion-blur ... (Claude)"; update STATE before commit/stop.
