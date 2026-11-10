# NATIVE-rt-64frame-preemption-gaps (1.6.9) — report

Agent: claude-opus
Result: done (cp1-3 done, cp4 untested: no 64-frame device; remaining 64-frame work moved to 1.6.10 per Manager 2026-11-09 20:55)

Journey status: no creator journey changed (test-only soak instrumentation + docs).

## What / why
Parent result: 1 h @64 = 77 misses / 0 overruns, worst blocks 4+ ms late starts. Task: find out what takes the CPU from the MMCSS thread.

- **cp1 gap recorder** (`native/audio-service/test/rt_test.cpp`, test-only, allocation-free, Windows-only): soak option `gaps`. For every block starting > 2 ms late: wall time, CPU before/after (`GetCurrentProcessorNumber`), how late the last high-res timer wait returned, longest spin step + the thread's cycles across it (`QueryThreadCycleTime`). Classes wake-late / spin-preempted / spin-running / catch-up. Prints a `SOAKGAP` summary + rows. Cycle calibration runs before the soak clock starts (first try calibrated after `start` and produced 14 bogus start-up rows; fixed).
- **cp2 affinity options**: `affinity=last` (pacer thread pinned to the last logical CPU), `affinity=not0` (every CPU but 0), printed as `SOAKAFFINITY`.
- **Finding**: every real gap is **wake-late**: the thread is blocked in its timer wait and is dispatched 3.1-9.3 ms after the timer expires; spin-preempted 0, spin-running 0 in all runs. The thread is never preempted while running.

## Measurements (quiet PC: planning/QUIET + planning/LANE-B-IDLE present, back-to-back, 2026-11-09 ~20:00-20:50 PT)

| `npm run soak:rt:buf -- 600 64 gaps ...` | Misses | Overruns | >2 ms late (wake-late/catch-up) | Worst late start |
|---|---|---|---|---|
| default | 1 | 0 | 1 (1/0) | 2489 us (timer 3480 us late, CPU 0 -> 17) |
| `affinity=last` (CPU 19) | 59 | 0 | 41 (24/17) | 8351 us (timer 9347 us late) |
| `affinity=not0` | 6 | 0 | 4 (3/1) | 4049 us (timer 5044 us late) |

Engine busy <= 101 us in every stall (phase schedule).

**cp3 verdict**: no variant <= 1/3 of the default; pinning is worse. Soak default unchanged. "Cause outside the process (DPC/ISR / timer-interrupt delivery); bar not reachable with a timer stand-in on this PC." (No 1 h run, per the checkpoint rule and the manager's wrap-up.)

**cp4**: untested: device offers only WASAPI exclusive 144..704 / shared 480 (Odyssey G95SC). test:native today again listed only the Odyssey (shared 480).

Details: docs/benchmarks/pro-readiness-1.6.9.md, section "64 frames: where the multi-millisecond gaps come from".

## Tests (real output)
- `npm run build:native`: ok (rt_test.cpp rebuilt, mm-rt-test.exe linked)
- `npm run test:rt`: **ALL PASSED** (after the final build)
- `npm run test:native`: **tests 71, pass 71, fail 0**
- `npm run typecheck`: clean (no output from tsc)
- Full `npm test`: **not run** (deviation): no TypeScript/JS source changed (only a C++ test binary, docs, planning); the manager asked to wrap up now.

## Commits
See Output in the task file / CODEX-LOG line.

## Deviations
- No 1 h run (cp3 condition not met) and no further soaks (Manager 2026-11-09 20:55).
- Full npm test skipped (see above).

## Follow-ups
- planning/queue/3513a-NATIVE-rt-64frame-asio-device-and-dpc-trace.md (1.6.10, after 3513 ASIO2): real 64-frame device via ASIO; inbox `wpr` DPC/ISR trace only if the real device also misses.

## Manager: delete
- planning/QUIET (quiet mode ended per manager; moving it to planning/_to_delete/ was refused in this session)
