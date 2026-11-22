# Task

Status: queued
Model: sonnet
Id: IMM-room-measurement
Release: 1.8.8
Slice: C (interchange and calibration)
Lane: A
Size: medium
Owns: src/shared/roomMeasure.ts (new, pure analysis), native/audio-service/src/ (only if capture needs engine support, via existing record path), src/renderer/src/components/music/ (Speaker setup additions), test/, docs/help/, docs/spec/immersive-limits.md
Must-not-touch: stable checkout/data, runner scripts, recording-safety code paths (reuse, do not alter), purchases/accounts
Tests: npm run typecheck; test/roomMeasure.test.ts (synthetic sweep + simulated delay/gain); npm test; npm run build
Depends: IMM-calibration-ui
Output: validated SHA(s), planning/reports/IMM-room-measurement.md

## Goal
Room measurement "where feasible": play a log sweep through each speaker, capture with the user's chosen input (existing capture/record path), estimate level and arrival delay per speaker and propose trim/delay values the user can apply or reject (never auto-apply). If no usable input/mic is available the feature stays hidden or disabled with a plain message.

## Checkpoints
1. Feasibility note with measured numbers (latency jitter, input noise floor) on this PC; go/no-go recorded. Done when the report has the numbers; no-go keeps pure analysis + manual entry and a DEFERRED-FEATURES row.
2. Implement pure analysis (sweep deconvolution, onset/peak delay, RMS level) with tests on synthetic signals (known delay +/- 1 sample, known gain +/- 0.1 dB). Done when tests pass.
3. Wire the guided flow if go: per-speaker sweep, result table, Apply (undoable). Hardware check through planning/hw.ps1 only when a real input exists; otherwise label "untested on hardware". Captured audio is never written plaintext for protected profiles.

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding). Commit: `1.8.8 immersive: IMM-room-measurement ... (Claude)`.
