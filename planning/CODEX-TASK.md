## STATE (updated 2026-11-21T15:30:00Z by cursor)
Last commit: 10b8db7f1 1.8.7 music: M87-debt-D import validation re-audit, justified no-op (Claude)
Done: cp1 audit table, cp2 immersive-limits.md, cp3 gaps + report
Next action: commit deliverables then stop
Failing: npm test 1 unrelated fail test/sampleStreamNative.test.ts (voice prefetch); targeted immersive tests 0 fail
Files in progress (uncommitted): docs/spec/immersive-limits.md, planning/reports/IMM-foundation-audit.md (plus finishing planning/*)

# Task

Status: ready
Model: sonnet
Id: IMM-foundation-audit
Release: 1.8.8
Slice: A (objects and speakers)
Lane: A
Size: small
Owns: docs/spec/immersive-limits.md (new), planning/reports/
Must-not-touch: stable checkout/data, runner scripts, src/ and native/ code (audit only)
Tests: npm run typecheck; targeted: node --import ./test/ts-hooks.mjs --test test/channelLayout.test.ts (and the surround panner/monitor speaker tests found at checkpoint 1)
Depends: PQ8-1.8.8
Output: docs/spec/immersive-limits.md, planning/reports/IMM-foundation-audit.md

## Goal
Verify the surround foundations that already exist and register the limits, so later tasks add only what is missing (never a second layout registry, panner or monitor stage). Journey: J1 stage mix/master/export, J4 sound-mix/delivery (preserve, no status change).

## Checkpoints
1. Audit table (feature | file/symbol | test | verdict exists/partial/missing) for: layout registry + routing (channelLayout.ts), surround panner (surroundPan.ts, SurroundPanner.h/.tsx), monitor speaker stage (monitorSpeakers.ts, MonitorSpeakers.h), VST3 bus negotiation, downmix/upmix rules, WAVE channel masks / RF64 / W64 > 4 GB, FLAC/AAC/Opus channel ceilings, device channel counts (WASAPI shared/exclusive, ASIO, CoreAudio). Done when every row has a file path and a quoted test result or "untested".
2. Write docs/spec/immersive-limits.md: measured/known limits register (device, plugin, file, CPU) and the verified 11.1 / 7.1.4 / 9.1.6 speaker positions the panner needs (source requires verification before spatial panning). Done when each limit cites a source or a measurement.
3. List gaps for IMM-foundation-gaps in the report. Done when every gap names a bounded fix <= 3 h or is deferred with reason.

Acceptance: planning/replan/IMM-1.8.8-COMMON.md (binding). Commit: `1.8.8 immersive: IMM-foundation-audit ... (Claude)`.
