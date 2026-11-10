# NATIVE-rt-thread-priority-and-stall-fix (1.6.9, queue 3462f)

Agent: claude-opus
Result: done (128-frame pass bar met; 64-frame target not met, every remaining miss attributed; follow-up planning/queue/3462fb-NATIVE-rt-64frame-real-device-and-pacer.md)

Journey status: no journey stage touched (native audio service + test pacer only); no UI, IPC protocol or export pipeline change.

## What / why
The 3462c soaks showed real audio-thread stalls (1 h @128: 46 misses / 6 overruns; @64: 466 / 44; working set trimmed to 4.6 MB). Fixed in `native/audio-service/src/RtThread.h` + `Main.cpp` + `test/rt_test.cpp`:
1. MMCSS "Pro Audio" at AVRT_PRIORITY_HIGH on the device callback thread (once per thread), fallback THREAD_PRIORITY_TIME_CRITICAL, logged; same on the soak pacer.
2. timeBeginPeriod(1) for the service lifetime (scoped).
3. 128 MB working-set floor (hard, else soft); engine lifetime buffers (10.4 MB) prefaulted + VirtualLocked before any device starts; delay/reverb buffers when claimed.
4. Audit: no allocation/lock/I/O/logging in `Engine::render` or the service callback; allocation guard in rt_test stays 0 (stall recorder included).
5. Stall recorder: worst 8 blocks with phase (drain, swap, render, output, schedule = late start), seqlock-published, allocation-free; soaks print SOAKSTALL/TRACKSSTALL.
6. (this session) Soak pacer spins only min(2 ms, period/4) and otherwise blocks on the high-resolution waitable timer: the old 2 ms spin kept the 64-frame MMCSS pacer at ~100 % and got it demoted/preempted (240 s A/B in the benchmarks doc). `spin<us>` / `noprio` reproduce the old setups. Manager check done: pacer thread runs MMCSS Pro Audio (high) and uses CREATE_WAITABLE_TIMER_HIGH_RESOLUTION (rt_test.cpp:480, :591; output line "SOAKRT thread: MMCSS Pro Audio (high)").

## Commits
- e1d042e3 cp1-5 (previous session)
- 5a9fec69 cp6a pacer spin margin, A/B options, unbuffered output
- (this commit) cp6 results, benchmarks doc, report, log

## Results (all real output; details docs/benchmarks/pro-readiness-1.6.9.md "R2 after the real-time thread / memory fix")
| Run | Before | After |
|---|---|---|
| 1 h @128 | 46 misses / 6 overruns / peak 202 % | **0 / 0** / 34.74 % (previous session, lane B busy) |
| 1 h @64, quiet PC (QUIET + LANE-B-IDLE present before start, no overlap) | 466 / 44 / 2033 % | **202 / 0** / 51.87 %, WS flat 15.0-15.3 MB |
| 1 h @64 contaminated (previous session, lane B building) | | 4158 / 294 (reported, not used as verdict) |
| soak:rt x3 @64/256/512/1024 | 1-3 / 0 / 0 / 0 | 5/0/0/0, 2/0/0/0, 16/0/0/0; overruns 0 everywhere |
| tracks 64 @256 | 1/1/2 misses, 3 overruns | 0/0/0, 0 |
| tracks 32 @128 | 0/1/0, 1 overrun | 0/0/0, 0 |

64-frame attribution: all worst blocks phase *schedule*, late start 2.4-4.2 ms (1 h) / ~1.13-1.19 ms (60 s runs); engine busy <= 87 us of 1333 us. Cause = the test pacer's wake-up latency (timer tick + scheduler), not engine work. Bar not loosened.

## Tests
- `npm run build:native`: ok (all targets up to date)
- `npm run test:rt`: ALL PASSED (allocation guard, stall recorder, rt helpers)
- `npm run typecheck`: ok (no output)
- full `npm test` (tap file): tests 3078, pass 3076, fail 1, skipped 1. Failure: `test/polySynthNative.test.ts:22` "native test binary is stale: run npm run build:native" — an mtime guard: `Main.cpp` (comment reword) is newer than `mm-synth-test.exe`, but mm_synth_test does not compile Main.cpp (CMakeLists.txt:89-93), so MSBuild correctly did not relink it. Not a code failure; the binary could not be forced to relink without a source change (running it directly was refused in this session). Will pass after the next build that relinks the synth test.
- `test:native` (tap): 71 tests, 70 pass, 1 fail: `audioServiceNative.test.ts:77` `ctl.devices('wasapi-shared')` returned not ok. Re-run of that file: 5/5 pass, real device "Odyssey G95SC" opened at 44.1/48 kHz x 256/512. Flaky device enumeration (first observed here); recorded for docs/FLAKY.md by the next QA task.

## Codex decisions
- Pass bar judged on the quiet run only; the contaminated run is reported, not counted.
- Left planning/QUIET in place: the manager note of 16:37 says the manager created it and removes it after the soak (agents cannot delete files). Manager: delete planning/QUIET.
- 64-frame gap goes to a follow-up (real-device run + pacer variant), not to engine changes: the engine is not the cause.

## Not done / follow-ups
- planning/queue/3462fb-NATIVE-rt-64frame-real-device-and-pacer.md: real-device 64-frame soak (WASAPI exclusive), event-driven pacer variant measured on a quiet PC.
- Shipped PolySynth/sampler cost at 32-64 tracks, insert-carrying export, physical unplug (from 3462c, unchanged).

## Manager: delete
- planning/QUIET (after reading this report)
