# Task: 1.8.7 slice D - AE-2 worker pool and RtEngine lanes, dark behind a flag (M87-AE2-preprocess)

Status: queued
Model: sonnet
Id: M87-AE2-preprocess
Release: 1.8.7
Lane: A
Size: small
Depends: M87-AE2-classify
Owns: native/audio-service/src/AdaptiveSched.h, native/audio-service/src/RtEngine.h, native/audio-service/src/Main.cpp, native/audio-service/test/adaptive_sched_test.cpp, src/shared/audioProtocol.ts, docs/FLAGS.md, docs/MAP.md, test/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; npm run test:adaptive; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm run docs:map:check; npm test and npm run build once before the last commit
Output: commit sha(s), parity and switch test output

Preservation: AE-2 (GO, conditional). Binding acceptance: planning/roadmap/drafts/1.8.7/508057-AE2-preprocess.md lines 16-37; docs/spec/2026-11-13-adaptive-audio-scheduling.md sections 4, 5, 7, 9 items 1, 2, 4; 1.8.7 PLAN AE-2 items 1 and 2 (`git show HEAD:planning/queue/5080-PLAN-1.8.7.md`).

## Goal and acceptance
Implement the fixed worker pool with a per-lane deadline scheduler (pool size cores minus 2, lead autotune), and the RtEngine Track/Graph lane integration with the switch via fresh chain, 16384-frame pre-roll and 128-frame cross-fade. Behind a feature flag that is off by default; the flag is recorded in docs/FLAGS.md with retirement criteria (MT-3). Done when the 96-track bench shows no audio-thread deadline misses with the pool, the parity memcmp test stays bit-identical, the parity fixture for every built-in effect allowed as PRE is sample-identical to RT-only, and the switch deviation is under 1e-5 after the cross-fade. Offline render is unchanged. The default is not changed here.

Journey: none new; J1 must still pass with the flag off.

## Numbered checkpoints
1. Audit RtEngine Track/Graph and Pdc.h for the lane insertion point. Confirm the pool is a thread pool inside the existing audio-service process, not a new process or engine. If that is not true, stop and record "needs owner" instead of implementing. Done when recorded.
2. Implement the pool, deadline scheduler and lane integration with the switch, behind the flag. Done when the parity, switch and 96-track bench outputs are quoted.
3. Record the flag in docs/FLAGS.md and regenerate docs/MAP.md. Commit `1.8.7 music: M87-AE2-preprocess ... (Claude)` with the flag off. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Default stays off; flipping it is the separate gate in DEFERRED-FEATURES "AE-2 default-on".
- The audio thread never waits on a lane or the pool.
- Never claim a benchmark result that the run did not produce.
