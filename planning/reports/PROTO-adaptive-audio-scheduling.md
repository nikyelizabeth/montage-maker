# PROTO-adaptive-audio-scheduling (AE-2)

Agent: Claude
Result: done
Recommendation: **GO** (conditional: ships dark behind a flag; default stays off until a QUIET soak passes)

## What
- Design doc: `docs/spec/2026-11-13-adaptive-audio-scheduling.md` (classification rules, switch triggers + mechanism, sync/mixing, PDC, AE-1 host, failure modes, benchmark, open items).
- Prototype (disabled): `native/audio-service/src/AdaptiveSched.h` (`mmas::PreLane`, lock-free SPSC stereo ring + worker, wait-free `pull`), not included by the engine. Built only with `-DMM_ADAPTIVE_SCHED=ON` (CMake option default OFF) into `build-as/` (gitignored). Test/bench `native/audio-service/test/adaptive_sched_test.cpp`; `npm run test:adaptive`.
- Touched modules: native/audio-service (new files + CMake option), package.json (script), .gitignore, docs/MAP.md (regenerated), planning/queue/5080-PLAN-1.8.7.md (AE-2 implementation section). No shipping defaults or engine code changed.

## Results (real output)
`npm run test:adaptive` -> `ALL PASSED`:
- parity: 8 tracks (6 pre-processed lanes, 2048-frame blocks) vs real-time-only 64-frame blocks, 96000 frames: `memcmp` identical, 0 demoted pulls.
- block invariance: pre blocks 256 / 1024 / 4096: first differing frame -1, max diff 0 (bit-identical).
- underrun: empty-ring pull returns false in 0.1 us (audio thread never waits).
- switch (lane -> RT with fresh chain + pre-roll): 1024 frames: 0.25 ms prepare, max diff 0.083; 4096: 1.1 ms, 0.0072; 16384: 3.3 ms, 2.4e-6. Not sample-identical on first blocks; decision = 16384 pre-roll + 128-frame cross-fade.
Benchmark (64-frame callbacks, 1333 us budget, 4-insert chains; PC not QUIET so tails are indicative):
- 24 tracks: RT-only p99 1306 us (2% headroom, 24 misses); 3/4 pre 614 us (54%, 2 misses); all-but-one pre 259 us (81%, 0).
- 48 tracks: RT-only p99 1664 us (-25%, 159 misses); 3/4 pre 1122 us (16%, 21); all-but-one pre 324 us (76%, 1).
- 96 tracks: RT-only p99 3007 us (-126%, 2237 misses); 3/4 pre 2296 us (-72%, 49); all-but-one pre 470 us (65%, 6).
`npm run typecheck` ok. `npm run docs:map:check` was stale before `npm run docs:map` regenerated it (2065 files). Full `npm test`/build not run: no TS/product code changed (native prototype off by default).

## Findings
- A stateful chain must never run on two threads: my first unpaced test consumer rendered a lane's chain inline after a miss while the worker also rendered it, giving max diff 0.9. The design forbids it (a miss promotes via fresh chain + pre-roll). Test consumers that wait, engine never waits.
- Gain is multicore-only (work moves, total CPU is not reduced). Thread-per-lane is the prototype's worst case; production needs a pool.
- Switches are not exact without state checkpoints (open item).

## Deviations / decisions
- Codex-style decision: prototype lives in a standalone header, not in RtEngine, to keep the shipping engine untouched; wiring is the GO implementation.
- No real hardware/Scarlett soak (not QUIET): listed as the gate before any default change.
- The dependency DAW-E6 shows `partial` in the log (3560b offline parity/CPU follow-up); PDC planning needed here is present (Pdc.h), so I proceeded.

## Manager: delete
- `native/audio-service/build-as/` (local build dir for the prototype; gitignored now) and the stray untracked `native/audio-service/src/PluginHost.cpp.tail.txt` (not mine).

## Follow-ups
Implementation tasks appended to `planning/queue/5080-PLAN-1.8.7.md` (AE-2 section, 5 items).
