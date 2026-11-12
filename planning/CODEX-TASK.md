## STATE (updated 2026-11-11 by claude-opus)
Last commit: DAW-MC2 cp1b (service setEngineWorkers, main setting, soak option, report) after 35f4cd33 cp1a
Done: design 8a + senior-engineer review; cp1a engine + pool + rt_test parity; cp1b protocol 12 setEngineWorkers, main audioengine.workers (auto dark), DeviceController applies before open, soak:tracks workers=N, docs; cp2 parity (rt + offline engine with pool bit-identical) in rt_test; cp4 fallback (0 workers = serial push path, pool refused while driven)
Next action: none in this task — remainder is planning/queue/3516b-DAW-MC2b-processing-threads-ui-quiet-soak.md (UI, help, QUIET soak/bench, instruments in nodes) then 3516b1 review.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: DAW-MC2
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: large
Depends: DAW-MC1
Owns: native/audio-service (graph scheduler, worker pool), src/main + renderer (worker-count setting), test/, docs/help
Must-not-touch: native/third_party

## Goal
EP-1: implement multicore graph processing per the DAW-MC1 design (only if MC1 report says GO; otherwise write the blocker and a DEFERRED-FEATURES row and stop).

## Checkpoints
1. Scheduler + worker pool in the service, enabled by default with "auto" worker count; setting Auto/1..N. Done when: native tests for dependency order, sidechain/bus dependencies, feedback-free graphs.
2. Parity: render-parity tests single vs multi thread on fixtures; offline render uses the same scheduler deterministically. Done when: parity passes on all fixtures.
3. Real-time safety: no allocations/locks on audio threads (instrumented test or assertion build), xrun soak at 128 frames on the heavy fixture via hw.ps1 soak-rt. Done when: soak clean, numbers in report.
4. Fallback: on worker failure or setting=1, single-thread path identical. Help page; report planning/reports/DAW-MC2.md, Status: done.

## DAW-MC1 result (added by claude-opus 2026-11-11): GO with conditions
Read planning/reports/DAW-MC1.md (table) and docs/spec/2026-11-11-multicore-audio-graph.md. Start from the proven prototype native/audio-service/src/ParallelGraph.h (level scheduler, generation-tagged claims, pull summing; `npm run test:mc`).
- Auto worker count: min(physical cores - 1, 4) at <= 64 frames, min(physical cores - 1, 8) above; 0 below 4 logical cores or when nodes < 2 x participants (64 frames stopped scaling at 4 workers: 2.8x; 128: 5.2x at 15; 512: 9.3x at 15).
- "Enabled by default" only after a QUIET-PC `npm run bench:mc -- 10` + soak-rt at 64/128 shows no p99 regression vs single thread; until then ship with the setting default 0 (dark). MC1 numbers were measured with lanes B/C running (contaminated).
- Bit-identical to the 1-worker reference is a hard test; re-run every rt_test bit-exact fixture at 0/1/N workers. Keep each node's serial addition sequence (design section 3).
- The level-barrier spin is the one RT-rule exception: get the integration design reviewed by senior-engineer (Sonnet) before coding; publish worst join wait into Engine::stalls / EP-4.
