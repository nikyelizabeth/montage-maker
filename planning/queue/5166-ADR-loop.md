# Task

Status: queued
Model: sonnet
Id: ADR-loop
Release: 1.8.9
Lane: A
Size: large
Owns: src/shared/music/punch.ts + recording.ts (additive), src/main/ (ADR session glue), native/audio-service/ only if audit proves a native gap, test/, docs/help/
Must-not-touch: stable checkout/data, runner scripts; no second recorder
Tests: npm run typecheck; punch/recording/ADR tests; npm run test:native + test:rt via planning/hw.ps1 if native touched; npm test; npm run build
Depends: cue-ui
Output: validated SHA(s), planning/reports/ADR-loop.md

## Goal
Loop record with picture: connect a cue's range to the existing loop/punch/pre-roll recorder and the synchronized picture transport; every pass is preserved as a take; reuse latency reporting, cue mixes, feedback-safe monitoring and bounded native handoff. Recording-loss risk: sonnet. Journey: J4.

## Checkpoints
1. Audit recorder/transport/take-stack contracts; narrow Owns to exact paths. Done when listed.
2. Cue-range loop with pre-roll, count-in, picture playing in sync. Done when the generated click/flash fixture records three loop passes, excludes pre-roll, preserves old takes and matches expected sample/frame positions; measured drift and tolerance recorded; no RT allocation/locks/disk/IPC waiting (native zero-alloc test unchanged and green).
3. Real harness: arm, loop three passes, stop, takes visible on the cue. Done when screenshot path + output quoted; help page current.

Acceptance: planning/replan/POST-1.8.9-COMMON.md (binding). Commit: `1.8.9 audio post: ADR-loop ... (Claude)`.
