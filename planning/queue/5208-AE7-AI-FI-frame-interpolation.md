# Task

Status: queued
Id: AE7-AI-FI-frame-interpolation
Release: 1.8.10
Lane: A
Agents: claude
Model: sonnet
Size: large
Owns: src/main/enhance/, src/shared/montage/ (derived clip flags only), src/shared/music/ (none), test/interp*.test.ts (new), docs/help/
Must-not-touch: stable checkout/data, runner infrastructure, game frame-generation APIs (forbidden), project file format except the generated-frame flag
Tests: npm run typecheck; test/interp*.test.ts (new); test/edit.test.ts; test/projectFile.test.ts; full npm test and npm run build before the release's last commit
Depends: AI-SR-super-resolution-foundation
Output: validated commit SHA(s), test output, generated-frame preview screenshot

## Goal
Frame interpolation (AE-7 and CSV row AI-FI): smooth slow motion and fps conversion (30 to 60 where supported). Interpolated frames flagged; originals kept; timestamps from the timebase, VFR included; audio stays in sync; separate from game frame-generation APIs (not used at all).

## Numbered checkpoints
1. Audit: the timebase code, the speed and retime code (TL-retime from 4817-4821 when present), and ARCHITECTURE-READINESS interpolation sections. Done when reused code is listed.
2. Interpolation (flow-based CPU fallback, optional learned model under the AI-SR manifest) producing a derived clip with generated frames flagged. Done when a test checks the output frame count and timestamps against the source timebase for a constant-rate and a VFR fixture.
3. Scene-cut detection, artifact controls, generated-frame preview, audio sync check, preview and export parity. Done when a parity test shows the preview frame equals the export frame, and an audio-offset test shows zero drift. Help page and screenshot.

## Binding
planning/replan/1.8.10-common-rules.md, rules 5, 6 and 7.

## Manager decisions
- Flow-based CPU fallback is required; a learned model is optional and only through the manifest.
