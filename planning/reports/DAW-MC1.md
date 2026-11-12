# DAW-MC1: multicore audio graph — design, prototype, benchmark

Agent: claude-opus
Result: done
Release: 1.6.11 · Lane A · Model opus

Journey status: no creator journey changes; the shipping engine is untouched (prototype is disabled and not linked into the service). No journey stage regressed.

## What and why
EP-1 (ADDENDUM-ENGINE-PRIORITIES) + ME-2 (ADDENDUM-MIX-ENGINE): decide, with evidence, whether to spread the native mixer graph over cores before VST3 hosting.

- **cp1 design** — `docs/spec/2026-11-11-multicore-audio-graph.md`: topological levels (why not work stealing), RT-safe worker pool (pre-created, MMCSS Pro Audio HIGH, per-worker wake events, generation-tagged CAS claims, no locks/allocation), the one explicit exception (audio thread spins at a level barrier only for nodes already claimed by a worker, measured as join wait), determinism by pull summing in fixed sender order, parity rule versus the current serial engine, plugin-host processes as post/collect stages (DAW-E1, AE-1 Shared/Grouped/Individual), PDC per input edge, fallbacks, worker-count setting (`auto | 0 | 1..N`), ME-2 single mixer control layer (one validated undoable op path; atomics + graph swap into the engine; automation as pure function of the timeline sample for live/offline parity), acceptance list for 3516.
- **cp2 prototype** — `native/audio-service/src/ParallelGraph.h` (`kEnabledInService = false`; not included by Main.cpp/RtEngine.h; shipping defaults unchanged). Models the routed path of `Engine::mixGraph` with the real `mmdsp::Chain` inserts, pan law, polarity, folder gain, pre/post sends, buses, aux returns, master chain. `test/mc_bench.cpp` → `mm-mc-bench` (`npm run test:mc`, `npm run bench:mc -- <s>`).
- **cp3 benchmark** — table below.

## Commits
- b27c8f82 DAW-MC1 cp1+cp2 (design, prototype, test, CMake target, npm scripts, README, MAP)
- (this commit) cp3 report, STATE, log

## Tests (real output)
`npm run test:mc` → `ALL PASS` (hardware_concurrency 20). Per fixture (small: 12 nodes / 3 levels; heavy64: 71 nodes / 3 levels) × block 64/128/333/512 × workers 0/1/2/3/19:
- `parallel == serial bit for bit` (memcmp of float output, 1 s at 48 kHz) — all PASS; tolerance needed: **none** (bit-identical).
- `no allocation during render (0)` — all PASS (global `operator new` counter covering every thread).
- workers ≥ 2 really render nodes, e.g. `heavy64 block 64 workers 19: worker threads rendered 51226 nodes`.
- `heavy64 block 64: two runs with all workers are identical` PASS; `a self/backward edge is refused at build time` PASS; `kEnabledInService == false` PASS.

Before the last commit: `npm run typecheck` clean; `npm test` → tests 3895, pass 3892, fail 0, skipped 3; `npm run test:native` → tests 88, pass 86, fail 0, skipped 2 (MM_ASIO_OPEN / MM_REAL_PLUGIN_TESTS gated); `npm run build` ok; `npm run build:native` ok (all targets incl. mm-mc-bench); `npm run docs:map` regenerated. No in-app harness check (no UI change).

## Benchmark (cp3)
Fixture heavy64: 64 tracks × (HighPass, EQ, Compressor, Gate, LowPass; +Delay on every 8th), 4 group buses (EQ+Comp), 2 reverb aux returns (pre+post sends from every track), 1 submix bus, master EQ+Comp+Limiter. 48 kHz. Paced: a "callback" every period (sleep to −1.2 ms, then spin), bench thread MMCSS Pro Audio (high), workers sleep between blocks so wake-up latency is included. Xrun = render time > period. 3 s per row. CPU: 20 logical cores.

**Measurement condition: CONTAMINATED** — lanes B and C were running (AGENT-LOCK-B, AGENT-LOCK-C present, no QUIET). Absolute times/max values are indicative; ratios are the useful part. Single run.

| block | workers | avg µs | p99 µs | max µs | period µs | load avg % | load p99 % | headroom % | xruns | speedup | join wait µs/block |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 64 | 0 | 551.0 | 764.4 | 1031.1 | 1333.3 | 41.3 | 57.3 | 58.7 | 0/2250 | 1.00 | 0.0 |
| 64 | 1 | 312.0 | 426.6 | 578.8 | 1333.3 | 23.4 | 32.0 | 76.6 | 0 | 1.77 | 5.3 |
| 64 | 2 | 241.3 | 317.0 | 448.2 | 1333.3 | 18.1 | 23.8 | 81.9 | 0 | 2.28 | 10.0 |
| 64 | 3 | 217.1 | 293.0 | 425.0 | 1333.3 | 16.3 | 22.0 | 83.7 | 0 | 2.54 | 7.7 |
| 64 | 4 | 197.1 | 250.5 | 299.3 | 1333.3 | 14.8 | 18.8 | 85.2 | 0 | 2.80 | 5.5 |
| 64 | 5 | 204.4 | 265.3 | 636.9 | 1333.3 | 15.3 | 19.9 | 84.7 | 0 | 2.70 | 9.9 |
| 64 | 7 | 214.8 | 272.1 | 660.2 | 1333.3 | 16.1 | 20.4 | 83.9 | 0 | 2.57 | 12.6 |
| 64 | 9 | 224.2 | 324.5 | 605.9 | 1333.3 | 16.8 | 24.3 | 83.2 | 0 | 2.46 | 14.3 |
| 64 | 11 | 214.3 | 267.7 | 685.2 | 1333.3 | 16.1 | 20.1 | 83.9 | 0 | 2.57 | 17.2 |
| 64 | 15 | 218.0 | 265.9 | 369.5 | 1333.3 | 16.3 | 19.9 | 83.7 | 0 | 2.53 | 16.4 |
| 128 | 0 | 1082.4 | 1259.4 | 1502.9 | 2666.7 | 40.6 | 47.2 | 59.4 | 0/1125 | 1.00 | 0.0 |
| 128 | 1 | 585.3 | 789.9 | 993.7 | 2666.7 | 21.9 | 29.6 | 78.1 | 0 | 1.85 | 4.5 |
| 128 | 2 | 417.5 | 547.0 | 610.5 | 2666.7 | 15.7 | 20.5 | 84.3 | 0 | 2.59 | 11.4 |
| 128 | 3 | 348.7 | 477.5 | 565.2 | 2666.7 | 13.1 | 17.9 | 86.9 | 0 | 3.10 | 13.1 |
| 128 | 4 | 317.0 | 441.9 | 614.8 | 2666.7 | 11.9 | 16.6 | 88.1 | 0 | 3.41 | 22.1 |
| 128 | 5 | 287.9 | 393.7 | 487.6 | 2666.7 | 10.8 | 14.8 | 89.2 | 0 | 3.76 | 17.9 |
| 128 | 7 | 292.5 | 449.6 | 679.6 | 2666.7 | 11.0 | 16.9 | 89.0 | 0 | 3.70 | 37.1 |
| 128 | 9 | 275.6 | 428.1 | 695.8 | 2666.7 | 10.3 | 16.1 | 89.7 | 0 | 3.93 | 53.2 |
| 128 | 11 | 248.0 | 394.4 | 532.0 | 2666.7 | 9.3 | 14.8 | 90.7 | 0 | 4.36 | 50.0 |
| 128 | 15 | 209.8 | 302.0 | 663.0 | 2666.7 | 7.9 | 11.3 | 92.1 | 0 | 5.16 | 39.6 |
| 512 | 0 | 5702.4 | 7998.7 | 9095.4 | 10666.7 | 53.5 | 75.0 | 46.5 | 0/281 | 1.00 | 0.0 |
| 512 | 1 | 3452.1 | 4568.6 | 5006.1 | 10666.7 | 32.4 | 42.8 | 67.6 | 0 | 1.65 | 78.4 |
| 512 | 2 | 2346.2 | 3208.2 | 3577.3 | 10666.7 | 22.0 | 30.1 | 78.0 | 0 | 2.43 | 146.1 |
| 512 | 3 | 1689.3 | 2322.0 | 2386.5 | 10666.7 | 15.8 | 21.8 | 84.2 | 0 | 3.38 | 157.5 |
| 512 | 4 | 1458.5 | 1962.4 | 2146.6 | 10666.7 | 13.7 | 18.4 | 86.3 | 0 | 3.91 | 164.9 |
| 512 | 5 | 1281.9 | 1741.6 | 1746.9 | 10666.7 | 12.0 | 16.3 | 88.0 | 0 | 4.45 | 161.4 |
| 512 | 7 | 1047.9 | 1386.4 | 1560.1 | 10666.7 | 9.8 | 13.0 | 90.2 | 0 | 5.44 | 165.9 |
| 512 | 9 | 847.1 | 1178.6 | 1310.9 | 10666.7 | 7.9 | 11.0 | 92.1 | 0 | 6.73 | 169.7 |
| 512 | 11 | 785.7 | 1113.4 | 1182.3 | 10666.7 | 7.4 | 10.4 | 92.6 | 0 | 7.26 | 188.0 |
| 512 | 15 | 614.6 | 782.6 | 839.0 | 10666.7 | 5.8 | 7.3 | 94.2 | 0 | 9.28 | 140.0 |

Observations
- Single thread already uses 41–54 % average and up to 75 % p99 of the period on this fixture: a realistic project with VST3 plugins (typically 5–50× a built-in insert) would xrun single-threaded long before 64 tracks.
- 64 frames: scaling stops at ~4 workers (2.8×). Per-node work is ~8 µs per block, so wake-up + barrier cost dominates beyond that; more workers mostly add join wait and worse max.
- 128 frames: 3.4× at 4 workers, 5.2× at 15. 512 frames: near-linear to 9.3× at 15.
- The single-thread cost per frame is higher at 512 (11.1 µs/frame) than at 64 (8.6 µs/frame); likely cache footprint of 71 per-node buffers at 512 frames plus contamination. 3516 should re-measure on a QUIET PC.
- 0 simulated xruns in any row (the fixture fits single-threaded on this CPU); the gain shows as headroom: 58.7 % → 85.2 % at 64 frames, 59.4 % → 92.1 % at 128.
- p99/max with 5+ workers at 64 frames are noisier (636–685 µs max): more threads to wake = more exposure to the busy machine. Supports a capped auto count.

## Go / no-go for 3516
**GO**, with these conditions written into 3516:
1. Auto worker count = `min(physical cores − 1, 4)` for buffers ≤ 64 frames, `min(physical cores − 1, 8)` for larger buffers, 0 below 4 logical cores or when the graph has < 2 × participants nodes (updates design §6, which said cap 8 for all sizes).
2. Keep pull summing; bit-identical to the 1-worker reference is a hard test (as in mm-mc-bench); re-run every `rt_test` bit-exact fixture at 0/1/N workers.
3. Re-measure on a QUIET PC with `npm run bench:mc -- 10` (and on the Scarlett Solo 3rd gen at 64/128 via the real device) before enabling by default; ship dark (setting default `0`) until that run shows no p99 regression versus single thread.
4. Publish `joinWaitNs` worst-per-block into `Engine::stalls`/EP-4 so a slow worker is visible.

## Decisions (Codex decision, safest option)
- Prototype as a standalone header + bench target instead of editing `RtEngine::mixGraph`: the task says "behind a disabled flag" and Must-not-touch shipping defaults; a separate header cannot change service behaviour. 3516 integrates.
- Level barrier spin on the audio thread is accepted for the prototype as the one documented RT-rule exception (design §2) — 3516 must get it re-reviewed (senior-engineer) before integration.

## Deviations
- `package.json` (not in Owns): two scripts `test:mc` / `bench:mc` — needed because direct exe runs are refused in agent sessions (CURRENT-RULES §9 "add a package.json script").
- `native/audio-service/CMakeLists.txt`, `native/audio-service/README.md`, `docs/MAP.md` (regenerated) — required build/contract updates for the new target.

## Follow-ups
- 3516 (already queued, planning/queue/3516-DAW-MC2-multicore-graph-implementation.md): the conditions above were appended to it as "DAW-MC1 result".
- No partial remainder, so no new queue file.
- Dirty paths on entry (not mine, not committed): native/audio-service/src/Main.cpp (no content diff, line endings), many planning/* runner files.
