## STATE (updated 2026-11-09T22:00 by claude-opus)
Last commit: (cp1-5 code commit, this one)
Done: cp1 MMCSS/TIME_CRITICAL (RtThread.h, service callback + soak pacer), cp2 timeBeginPeriod(1) service lifetime, cp3 working-set floor + engine buffer prefault/VirtualLock, cp4 audit (render path already alloc/lock-free; recorder alloc-free, tested), cp5 stall recorder (worst 8 blocks, phase); build:native ok, test:rt ALL PASSED, test:native 71/71
Next action: cp6 soaks (soak:rt, 1h128, 1h64, tracks; noprio A/B), benchmarks doc, report, full npm test + typecheck
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: NATIVE-rt-thread-priority-and-stall-fix
Release: 1.6.9
Lane: A
Size: large
Depends: 3462d (finish its soaks first so the before-numbers are on record)
Owns: native/audio-service/src (RtEngine.h, Main.cpp, RecEngine.h, SourceHost.h, any new RtThread.h), native/audio-service/test/rt_test.cpp, native/audio-service CMake (link avrt/winmm), docs/benchmarks/pro-readiness-1.6.9.md, planning/reports
Must-not-touch: export pipeline output (render hashes must stay identical), IPC protocol, UI

# Goal
Pro-readiness soak (3462c, 2026-11-09) shows real stalls on the audio thread:
- 1 h @128 frames: 46 deadline misses, 6 callback overruns, CPU peak 202 %
- 1 h @64 frames: 466 misses, 44 overruns, CPU peak 2033 % (one block took ~20x its budget)
- working set dropped to 4.6â€“7.8 MB mid-run (trimmed by Windows â†’ page faults on return)
The source has no MMCSS / timer-resolution / memory-lock code. Fix the causes, measure, don't explain away.

1. Audio callback thread: AvSetMmThreadCharacteristicsW(L"Pro Audio") + AvSetMmThreadPriority(AVRT_PRIORITY_HIGH) (revert on exit); fall back to THREAD_PRIORITY_TIME_CRITICAL if MMCSS fails; log which applied. Also apply to the test pacer thread so tests match the real engine.
2. timeBeginPeriod(1) for the service lifetime (paired timeEndPeriod) where the pacer/waits rely on it; prefer event-driven waits.
3. Working set: SetProcessWorkingSetSizeEx with a sensible minimum + VirtualLock on audio buffers / voice pools / graph memory; pre-touch (prefault) all buffers at start and on graph swap (off the audio thread).
4. Audit the callback path for allocation, locks, logging, file I/O, std::function/shared_ptr copies, exceptions â€” replace with preallocated / lock-free / deferred-to-worker. Add a debug-build guard that counts allocations on the audio thread (test asserts 0).
5. Stall instrumentation: record the duration + timestamp of the worst N blocks and what phase they were in (graph swap, command drain, render, output) â€” so remaining misses are attributable.
6. Re-run: soak:rt x3, soak:rt:1h128, soak:rt:1h64, soak:rt:tracks; export hash test unchanged.
Pass bar (idle PC): 128 frames â†’ 0 callback overruns/hour and â‰¤ 2 misses/hour; 64 frames â†’ report honestly, target â‰¤ 10 misses/hour. If the bar is not met, report the attributed causes and what's left; do not loosen the bar.
Gates: build:native, native tests, typecheck, npm test.

## Platform fit
- Reuses: RtEngine, rt_test soak modes
- Registers: none
- Specialised: Windows-only APIs behind #ifdef _WIN32
- Tests: allocation guard, soak results in benchmarks doc
- New shared pattern?: no
- Workflow: music
- Priority tier: n/a
- Map: native audio rows
- Deviations from the board: none
