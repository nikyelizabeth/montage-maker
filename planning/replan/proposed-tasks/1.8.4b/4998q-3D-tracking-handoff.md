# Task

Status: queued
Model: sonnet
Agents: claude
Id: 3D-tracking-handoff
Release: 1.8.4b
Lane: A
Size: small
Depends: 3D-cameras-dof
Owns: src/shared/scene3d/trackData.ts (new: versioned camera-track + point-cloud JSON schema, validation, "apply to camera" op), test/scene3dTrack*.test.ts, docs/spec/ (3d-compositing spec section), planning/roadmap/ (one line added to the PLAN 5520 hand-off list)
Must-not-touch: stable checkout/data, any tracker/solver code (it does not exist; producer is 1.8.18 PLAN 5520)
Tests: typecheck; `test/scene3dTrack.test.ts` (schema validation, bounds, frame-rate/time conversion to project time via the shared time model, apply-to-camera creates keyframes, bad/huge input rejected)
Output: commit sha
Patent: none known

## Goal
The 3D side of "3D camera tracking hand-off from motion tracking": a versioned, bounded track-data contract (per-frame camera pose + field of view, optional sparse 3D points and per-point confidence, source frame rate/start time) and an undoable command that applies it to a camera as keyframes and shows the points as null objects. A synthetic fixture (generated in the test) stands in for real tracker output. The solver and the "send tracker to 3D camera" button belong to 1.8.18; this task adds the consumer interface line to PLAN 5520's hand-off list and ships no stub tracker or fake feature in the UI (import only from a track file, behind the flag).

## Numbered checkpoints
1. Schema. Done when valid/invalid track files are accepted/refused with typed errors (tests).
2. Apply. Done when applying the fixture creates the expected keyframes at project time with undo restoring the old camera.
3. Hand-off. Done when the PLAN 5520 hand-off line exists and the spec documents the file format and versioning.

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: 3D-tracking-handoff ... (Claude)"; update STATE before commit/stop.
