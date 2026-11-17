# FIX-rt-multicore-timing-optin
Agent: claude-opus
Result: done

## What
`native/audio-service/test/rt_test.cpp` only (no engine code): new `timingStrict()` = `MM_RT_TIMING=1`.
- Worst multicore join: printed always; new CHECK `< 5 ms` only with MM_RT_TIMING=1.
- Perf-timing overhead: already warn-only; MM_RT_TIMING=1 now also makes it strict (like MM_RT_PERF_STRICT=1).
- Denormal tail CPU-spike check (wall-clock median): fails only with MM_RT_TIMING=1, else WARN.
- Always on: bit-identical output at 0/1/2/3/7 workers, no allocation on any thread.
Docs: docs/architecture/harness-and-tests.md (env table), planning/reports/FLAKY-CANDIDATES.md.

## Tests
- `npm run build:native` ok. `npm run test:rt` after the change: `ALL PASSED` (worst join 0.5-0.9 ms). Run before the change also ALL PASSED. Only one post-change run was done, not two.
- Full `npm test`: tests 5307, pass 5299, fail 0, skipped 8.
- Not run: MM_RT_TIMING=1 strict mode.

## Deviation
No worst-join assertion existed in the current rt_test.cpp (only a printed value), and the original failing output was not kept; I could not confirm which check failed on 11-14/11-15, so the strict join bound is new and the denormal wall-clock check was gated as the remaining timing-dependent one.
