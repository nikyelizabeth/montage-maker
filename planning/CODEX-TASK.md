## STATE (updated 2026-11-09T19:00 by claude-opus)
Last commit: cc90c452 (parent); this commit = cp1 + cp2 code
Done: cp1 (default device offers no 64: exclusive 144..704, shared 480), cp2 code (pacer=event), polySynth guard scope, FLAKY row
Next action: with planning/QUIET + LANE-B-IDLE present, run 240 s @64 for timer spin333/667/1000 and pacer=event; record in benchmarks doc
Failing: none
Files in progress (uncommitted): planning/QUIET (created, not committed)

# Task

Status: ready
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
