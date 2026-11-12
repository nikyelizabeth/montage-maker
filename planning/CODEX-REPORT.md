# DAW-MC1 multicore audio graph: design + prototype + benchmark

Agent: claude-opus
Result: done

Journey status: no journey change; shipping engine untouched (prototype disabled, not linked into the service); nothing regressed.

- cp1: docs/spec/2026-11-11-multicore-audio-graph.md (levels, RT worker pool, the one barrier-spin exception, pull summing for determinism, plugin host/AE-1/PDC, fallback, worker setting, ME-2 control layer, 3516 acceptance).
- cp2: native/audio-service/src/ParallelGraph.h (kEnabledInService = false) + mm-mc-bench. `npm run test:mc` ALL PASS: parallel == serial bit for bit (2 fixtures x 4 block sizes x 0/1/2/3/19 workers), 0 allocations, workers really render nodes.
- cp3: paced benchmark, heavy 64-track fixture, 0 xruns in all rows; speedup 2.8x at 64 frames (stops at 4 workers), 5.2x at 128, 9.3x at 512 (15 workers). Measured with lanes B/C running (contaminated, indicative). GO for 3516 with conditions (capped auto count, ship dark until a QUIET re-measure, bit-exact tests, barrier-spin review), appended to planning/queue/3516-DAW-MC2-multicore-graph-implementation.md.
- Tests: typecheck clean; npm test 3895 / 3892 pass / 0 fail / 3 skipped; test:native 88 / 86 pass / 0 fail / 2 skipped; build + build:native ok.
- Deviation: package.json scripts test:mc / bench:mc (not in Owns; direct exe runs are refused in agent sessions).

Full report: planning/reports/DAW-MC1.md
