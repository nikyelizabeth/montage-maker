## STATE (updated 2026-11-09T17:05 PT by claude-opus)
Last commit: (pacer spin-margin commit, this one) after e1d042e3 cp1-5
Done: cp1-5 (see e1d042e3); pacer spin margin min(2 ms, period/4) + `spin<us>`/`noprio` options, unbuffered stdout, comment reword (rtIsolation trap); pacer verified MMCSS Pro Audio + CREATE_WAITABLE_TIMER_HIGH_RESOLUTION; 1 h @128 0/0 (met); 240 s @64 A/B on record in docs/benchmarks/pro-readiness-1.6.9.md (uncommitted, placeholders MISSES64/SOAKRT3/STALL64)
Next action: wait for planning/LANE-B-IDLE (manager's QUIET exists), run soak:rt:1h64 quiet, soak:rt x3, fill placeholders, full npm test + typecheck, report, log
Failing: none
Files in progress (uncommitted): docs/benchmarks/pro-readiness-1.6.9.md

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


## Manager note 2026-11-09 15:25
Known test trap: test/rtIsolation.test.ts scans the callback body text for "new " — your comment "(first callback on a new thread)" inside audioDeviceIOCallbackWithContext trips it. Reword the comment (e.g. "on a fresh thread"); do not weaken the test.


## Manager note 2026-11-09 16:22 — 64-frame soak result is contaminated, re-run it on a quiet PC
Result 4158 misses / 294 overruns, but SOAKSTALL attribution shows almost all are "schedule (late start)" (engine busy ~60 us; thread woke up to 15.7 ms late) and the miss spikes line up with lane B building native code + running npm test on the same PC (600-1200 s and 2400-3000 s windows). Report this honestly, then RE-RUN `soak:rt:1h64` in quiet mode: create planning/QUIET, wait until planning/LANE-B-IDLE exists (poll every 60 s, up to 3 h), run the soak, delete planning/QUIET afterwards (always, even on failure). Also verify the test pacer thread itself gets MMCSS Pro Audio and a high-resolution waitable timer (CREATE_WAITABLE_TIMER_HIGH_RESOLUTION) so "late start" measures the engine path, not a coarse timer. Pass bar unchanged (128f already met). Do not weaken the test.

## Manager 2026-11-09 16:37
I created planning/QUIET for your current 1 h @64 soak (lane B will idle once its current FFmpeg build session ends; that build overlaps the first part of your soak — note the overlap window in the report). The manager removes QUIET after your soak; do not leave your own QUIET behind.
