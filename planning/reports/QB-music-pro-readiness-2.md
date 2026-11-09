# QB-music-pro-readiness-2 — report

Agent: Claude
Result: partial (cp1, cp2 done; cp3-5 moved to queue file 3462d-QB-music-pro-readiness-3.md)

## What
- `native/audio-service/test/rt_test.cpp`: new `soakbuf <s> <buffer>` mode (single buffer size, working set via `K32GetProcessMemoryInfo`, progress line every 10 min, `SOAKRAM` line); `soak` also prints `SOAKRAM`.
- `package.json`: `soak:rt:buf`, `soak:rt:1h128`, `soak:rt:1h64`.
- Results in `docs/benchmarks/pro-readiness-1.6.9.md` (sections "1-hour soak" and "64-frame misses repeated 3x").

## Evidence (real output)
- `npm run build:native` OK; `npm run soak:rt:buf -- 20 128`: 0 misses, cpu avg 1.65 %, RAM 13.0→13.4 MB.
- 1 h, 128 frames: 46 misses, 6 callback overruns, cpu avg 1.64 %, peak 202.44 %, RAM 13.0/13.4/7.8 MB.
- 1 h, 64 frames: 466 misses, 44 callback overruns, cpu avg 1.93 %, peak 2033.72 %, RAM 13.0/13.4/4.6 MB.
- `soak:rt` x3: 64 frames 1 / 0 / 3 misses; 256/512/1024 frames 0 misses in every run.
- Not a clean pass: misses are bursts of single long blocks (stalls) on a shared busy PC; not proven to be OS-only. No device used. Typecheck/full npm test/build not rerun (test-tool and scripts change only; last-commit gate belongs to the final checkpoint in 3462d).

## Deviations / decisions
- Agent could not run the exe directly (refused), so added npm scripts.
- Misses reported as-is, not explained away.

## Not done
cp3 (32/64-track projects, dynamic add/remove, seek/loop), cp4 (disconnect/reconnect, export x2 hash), cp5 (full tests, checklist R1/R2/R6/R8) — see 3462d.
