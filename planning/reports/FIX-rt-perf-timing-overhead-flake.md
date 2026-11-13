# FIX-rt-perf-timing-overhead-flake (1.6.11, lane A)

Agent: claude-opus
Result: done

## Journey status
No journey change (native test-only fix). Unblocks dev builds that stopped on this flake (dev-16, 03:25).

## What / why
`native/audio-service/test/rt_test.cpp` `testPerfTiming()`: the timing-overhead bound (15 % single thread, 25 % with
3 workers) is a benchmark, not a correctness check, and still flaked under machine load after 3499e4 (dev-16 failed on
rt_test.cpp:2657 while two lanes were busy).

- Correctness checks unchanged and still always FAIL: timing off records nothing, timing on is bit-identical to off,
  every fixture node + the master is timed, participants' time = tracks' time, no allocation on audio thread/workers,
  single-thread node time fits in busy time, worker count reported, reads return deltas.
- Overhead is now 5 trials; each trial = min busy time over 5 renders per mode, off/on interleaved. The test prints
  every trial and the median.
- It FAILS only when `MM_RT_PERF_STRICT=1` AND every one of the 5 trials is over the bound (consistently over).
- Without the variable, a median over the bound (or every trial over) prints a `WARN:` line with the numbers and does
  not fail. A real per-node cost regression (tens of %) still shows as WARN in every run and fails strict runs.
- Codex decision: "consistently over" = all 5 trials over (one quiet trial proves the cost is not intrinsic); median is
  the reported number.

## Commits
- see CODEX-LOG line / Output: native test: perf timing overhead is a strict benchmark only under MM_RT_PERF_STRICT (Claude)

## Tests (real output)
- `npm run build:native`: mm-rt-test.exe rebuilt (rt_test.cpp compiled, no errors).
- `npm run test:rt` run 1: `ALL PASSED`; 0 workers median +0.31 % (0/5 over), 3 workers median +0.61 % (0/5 over).
- `npm run test:rt` run 2: `ALL PASSED`; 0 workers median +0.51 %, 3 workers median +0.75 % (0/5 over).
- `npm run test:rt` run 3, while the full `npm test` ran in parallel (busy PC): `ALL PASSED`; 0 workers trials
  -3.68/+4.08/-7.77/-5.76/-15.71 % (median -5.76 %, min busy rose from ~100 ms to 160-225 ms); 3 workers trials
  +15.23/+16.30/+8.23/-7.44/+6.05 % (median +8.23 %, 0/5 over 25 %). Shows the noise the old single-trial bound hit.
- Strict run with `MM_RT_PERF_STRICT=1 npm run test:rt`: refused by the unattended permission mode (env-prefixed
  command); not run. The strict branch is a plain `CHECK(!consistentlyOver)` - untested here.
- Full `npm test`: `ℹ tests 4473`, `ℹ pass 4470`, `ℹ fail 0` (exit 0).
- `npm run docs:map:check` was stale (inventory hash covers rt_test.cpp); regenerated, 1-line hash change committed.

## Deviations
- Strict-mode run not executed (permission refusal above).
- No help/UI change (test only).

## Follow-ups
None. Release QA / quiet-PC benchmark runs can set `MM_RT_PERF_STRICT=1` to keep the overhead bound as a gate.
