## STATE (updated 2026-11-11T19:30 by claude-opus)
Last commit: (this commit) DAW-MC1 cp1+cp2: multicore design doc + disabled ParallelGraph prototype + mm-mc-bench determinism test
Done: cp1, cp2
Next action: cp3 run `npm run bench:mc -- 3` and write planning/reports/DAW-MC1.md with the table and go/no-go for 3516.
Failing: none (npm run test:mc ALL PASS)
Files in progress (uncommitted): none of mine (pre-existing dirty paths not mine: native/audio-service/src/Main.cpp line endings, planning/* runner files)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-MC1
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: medium
Depends: none
Owns: docs/spec (multicore design), native/audio-service bench prototype (disabled flag), planning/reports
Must-not-touch: native/third_party, shipping defaults

## Goal
EP-1 in planning/roadmap/ADDENDUM-ENGINE-PRIORITIES-2026-11-07.txt: design + benchmark multicore processing of the native audio graph before VST3 hosting.

## Checkpoints
1. Design doc docs/spec/<date>-multicore-audio-graph.md: dependency scheduling (topological levels or work-stealing), real-time-safe worker pool (pre-allocated, no locks/allocations on audio threads, priority/MMCSS on Windows), how plugin-host processes (DAW-E1, AE-1) and PDC fit, fallback, worker-count setting. Done when: doc covers each item.
2. Prototype behind a disabled flag: parallel processing of independent tracks/buses. Done when: native test shows output bit-identical (or within float tolerance documented) to single-thread on fixture projects.
3. Benchmark: heavy fixture (e.g. 64 tracks with built-in effects) at 64/128/512 frames: CPU headroom, xruns, scaling 1..N cores. Done when: table in planning/reports/DAW-MC1.md with go/no-go for 3516. Status: done.

ADDENDUM-MIX-ENGINE-2026-11-07 ME-2 (owner 01:44 PT): the design also defines one mixer control layer (faders, control surfaces, OSC, AI actions, automation -> same validated undoable operations; lock-free state updates to the engine; deterministic offline parity).
