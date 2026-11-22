# Task

Status: queued
Model: sonnet
Id: IMM-foundation-gaps
Release: 1.8.8
Slice: A (objects and speakers)
Lane: A
Size: medium
Owns: src/shared/music/channelLayout.ts, src/shared/music/surroundPan.ts, native/audio-service/src/SurroundPanner.h, native/audio-service/src/MonitorSpeakers.h, test/, docs/help/, docs/spec/immersive-limits.md
Must-not-touch: stable checkout/data, runner scripts, unrelated modules; no new layout registry/panner/monitor stage
Tests: npm run typecheck; test/channelLayout.test.ts; surround panner + monitor speaker tests; npm run test:native (final); npm test; npm run build; npm run docs:map:check
Depends: IMM-foundation-audit
Output: validated SHA(s), planning/reports/IMM-foundation-gaps.md

## Goal
Fill only the gaps the audit listed (e.g. speaker positions for layouts the panner lacks, downmix/upmix coverage, channel-count limits surfaced honestly, monitor stage beyond L/R/Sub if the audit says it is needed by calibration). Journey: J1, J4.

## Checkpoints
1. Re-read the audit report; pick gaps <= ~3 h; record exact files/tests. Done when listed. Larger gaps become follow-up files (prefix 5124 + letter) before REVIEW-1.8.8.
2. Implement each gap with tests. Done when new/updated tests pass, default stereo path is bit-identical (existing golden tests unchanged), stereo projects load no spatial processing.
3. Verify: full npm test, build, test:native, docs:map regenerated, help/limits page current. Done when outputs are quoted.

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding). Commit: `1.8.8 immersive: IMM-foundation-gaps ... (Claude)`.
