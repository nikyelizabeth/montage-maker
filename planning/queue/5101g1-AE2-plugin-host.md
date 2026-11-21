# Task: 1.8.7 slice D - AE-2 plugin host lanes, timeouts and demotion (M87-AE2-plugin-host)

Status: queued
Model: sonnet
Id: M87-AE2-plugin-host
Release: 1.8.7
Lane: A
Size: small
Depends: M87-AE2-preprocess
Owns: native/audio-service/src/AdaptiveSched.h, native/audio-service/src/RtEngine.h, native/audio-service/test/adaptive_sched_test.cpp, src/shared/audioProtocol.ts, test/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; npm run test:adaptive; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), stub-plugin IPC count and demotion output

Preservation: AE-2 (GO, conditional); plugin-host isolation and bypass-on-late/crash preserved. Binding acceptance: docs/spec/2026-11-13-adaptive-audio-scheduling.md section 6 (AE-1 host modes) and section 7 (failure modes); 1.8.7 PLAN AE-2 item 3 (`git show HEAD:planning/queue/5080-PLAN-1.8.7.md`).

## Goal and acceptance
AE-1 plugin host integration for lanes: per-block IPC at the lane block size, an rtOnly flag, and timeout demotion. Done when a stub-plugin test shows IPC calls reduced by the block ratio, and a stalled plugin is demoted to RT without any audio-thread wait. Plugins never get access to keys or profile folders; the permission broker is unchanged.

Journey: none new; preserves every passing journey.

## Numbered checkpoints
1. Audit the AE-1 host contract and the current per-block IPC. Record the block ratio and the timeout value. Done when recorded.
2. Implement per-lane-block IPC, rtOnly and timeout demotion, with the stub-plugin test. Done when the IPC count and demotion output are quoted.
3. Run the plugin-host security checks already in test/ and the adaptive tests; commit `1.8.7 music: M87-AE2-plugin-host ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Plugin hosting is security-sensitive: sonnet only; never weaken the broker or isolation.
- The audio thread never waits on IPC; a stalled plugin demotes.
