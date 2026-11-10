## STATE (updated 2026-11-09T20:10 by claude-opus)
Last commit: 295e29c6 cp1-2a; this commit = cp2 results, cp3, cp4
Done: cp1, cp2, cp3, cp4 (task done; 1 h @64 77/0, bar not met -> follow-up 3462fc)
Next action: none (runner promotes 3462fc); manager: move planning/QUIET to _to_delete
Failing: none
Files in progress (uncommitted): planning/QUIET (not tracked; move refused)

# Task

Status: done
Output: 295e29c6, (final commit "1.6.9 NATIVE-rt-64frame cp2-4")
Model: opus
Agents: claude-opus
Id: NATIVE-rt-64frame-real-device-and-pacer
Release: 1.6.9
Lane: A
Size: medium
Depends: NATIVE-rt-thread-priority-and-stall-fix (done, 5a9fec69 + report)
Owns: native/audio-service/test/rt_test.cpp, native/audio-service/src/RtThread.h, test/native/* (new 64-frame device soak test only), package.json (scripts only), docs/benchmarks/pro-readiness-1.6.9.md, docs/FLAKY.md, test/polySynthNative.test.ts (guard scope only), planning/reports
Must-not-touch: RtEngine render path, export pipeline output (render hashes identical), IPC protocol, UI, planning/QUIET handling by others
Tests: npm run typecheck, npm run test:rt, the new test file; full npm test + test:native before the last commit

# Goal
Parent result (planning/reports/NATIVE-rt-thread-priority-and-stall-fix.md): 128 frames met (0/0 per hour). 64 frames on a quiet PC: 202 misses / 0 overruns per hour vs target <= 10; every worst block is phase "schedule" (pacer woke 1.1-4.2 ms late), engine busy <= 87 us of 1333 us. The remaining gap is the stand-in pacer's wake latency, not the engine. Settle which it is on a real device and make the pacer a faithful stand-in.

# Checkpoints
1. Real-device 64-frame soak: if the default device offers WASAPI exclusive (or any backend) at 64 frames, run the service against it for 10 min (and 1 h if the 10 min run is clean) via a test-hook session, collecting the service's overrun/late counters. Done when: a result line (device, mode, frames, misses/overruns) is in the benchmarks doc, or "untested: device offers only <list>" with the device's real buffer list.
2. Pacer variant: add an event-driven pacer mode (`pacer=event`: a second MMCSS thread signals an auto-reset event on each period from the high-resolution timer, the audio thread blocks on the event like a WASAPI callback) and a `spin<us>` sweep (333, 667, 1000). Done when: 240 s @64 per variant on a quiet PC (create planning/QUIET, wait for planning/LANE-B-IDLE, list QUIET under "Manager: delete") with misses/overruns/worst-stall in the benchmarks doc.
3. Default the 64-frame pacer to the best measured variant only if it does not change 128+ results (re-run soak:rt x1). Done when: test:rt ALL PASSED and soak:rt @128..1024 still 0 misses.
4. Report + log; full npm test + test:native.

# Manager decisions (already made by the parent task)
- Pass bar stays: 64 frames target <= 10 misses/h, 0 overruns; never loosened. A contaminated (non-quiet) run is reported, never used as the verdict.
- No engine/render-path change for this: the engine is not the cause (stall recorder evidence).
- polySynthNative mtime-guard failure after a Main.cpp-only change is a stale-mtime artefact (mm_synth_test does not compile Main.cpp); fix only if trivially safe (e.g. compare against the target's own sources), never by weakening the guard.
- audioServiceNative device enumeration failed once then passed 5/5: add a row to docs/FLAKY.md (first observed 2026-11-09, NATIVE-rt-thread-priority-and-stall-fix).

## Platform fit
- Reuses: rt_test soak modes, RtThread.h helpers
- Registers: none
- Specialised: Windows-only APIs behind #ifdef _WIN32
- Tests: soak results in benchmarks doc
- New shared pattern?: no
- Workflow: music
- Priority tier: n/a
- Map: native audio rows
- Deviations from the board: none

## Manager 2026-11-09 19:35
This 1 h @64 run (spin 1000 us) is the LAST soak of this task: when it finishes, move planning/QUIET to planning/_to_delete/ immediately (before writing the report / running the suite) so lane B can merge and start the replanning program. Any further 64-frame work = a follow-up file, run in a later quiet window.
