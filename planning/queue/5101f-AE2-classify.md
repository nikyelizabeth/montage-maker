# Task: 1.8.7 slice D - AE-2 path classification and user override (M87-AE2-classify)

Status: queued
Model: sonnet
Id: M87-AE2-classify
Release: 1.8.7
Lane: A
Size: small
Depends: M87-AE2-decision
Owns: src/shared/music/, src/shared/audioProtocol.ts, native/audio-service/src/AdaptiveSched.h, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the classification fixture test; npm run test:adaptive
Output: commit sha(s), report with the classification fixture output

Preservation: AE-2 (GO, conditional, dark behind a flag). Binding acceptance: planning/roadmap/drafts/1.8.7/508056-AE2-classify.md lines 16-37; docs/spec/2026-11-13-adaptive-audio-scheduling.md sections 2 and 3 (rules, hysteresis, switch triggers); 1.8.7 PLAN AE-2 item 2 (classification rules 1-7, hysteresis) via `git show HEAD:planning/queue/5080-PLAN-1.8.7.md`.

## Goal and acceptance
Classify each track as RT or PRE by the design rules. Armed, monitored, live, editor-focused and parameter-edited tracks are RT. Non-deterministic, time-dependent or rtOnly plugins are RT, and unknown counts as RT. Plain playback tracks are PRE. Add the per-track user override (Auto default, Always real-time, Always pre-process). Always pre-process is refused with a reason for the RT rules. Done when fixtures show every rule, the hysteresis, and every refusal. This task adds classification logic only; it changes no audio path, and the flag stays off by default.

Journey: none (infrastructure for AE-2).

## Numbered checkpoints
1. Audit the design section 2 rules, the PLAN item 2 rules 1-7, and the current track model. Record touched symbols and refusal reasons. Done when recorded.
2. Implement classification as pure shared logic in src/shared/music/ with the override in the protocol, and fixtures for each rule, hysteresis and refusal. Done when output is quoted.
3. Run npm run test:adaptive. Commit `1.8.7 music: M87-AE2-classify ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Pure logic only; no audio-thread change in this task.
- Real-time callback never allocates, locks, or waits on IPC, disk or renderer.
- Tests never read planning/ files.
