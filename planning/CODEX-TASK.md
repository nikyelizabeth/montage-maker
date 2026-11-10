## STATE (updated 2026-11-09T21:10 by claude-opus)
Last commit: (this commit) 1.6.9 NATIVE-rt-64frame-preemption-gaps cp1-5
Done: cp1, cp2, cp3, cp4 (untested: no 64-frame device), cp5 (report, log; test:rt, test:native 71/71, typecheck; full npm test not run)
Next action: none in this task; follow-up planning/queue/3513a-NATIVE-rt-64frame-asio-device-and-dpc-trace.md (1.6.10).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: NATIVE-rt-64frame-preemption-gaps
Release: 1.6.9
Lane: A
Size: medium
Depends: NATIVE-rt-64frame-real-device-and-pacer (done, report planning/reports/NATIVE-rt-64frame-real-device-and-pacer.md)
Owns: native/audio-service/test/rt_test.cpp, native/audio-service/src/RtThread.h (diagnostics only), test/native/audioRtDeviceSoak.test.ts, package.json (scripts only), docs/benchmarks/pro-readiness-1.6.9.md, planning/reports
Must-not-touch: RtEngine render path, export pipeline output (render hashes identical), IPC protocol, UI
Tests: npm run typecheck, npm run test:rt; full npm test + test:native before the last commit

# Goal
Parent result: with a 1000 us spin margin the 64-frame soak gave 0 misses in 240 s but **77 misses / 0 overruns in 1 h** on a quiet PC (target <= 10/h). All worst blocks are phase *schedule* with 4.1-4.7 ms late starts in pairs (the MMCSS thread did not run for 3-4 ms), engine busy <= 59 us. Find out what takes the CPU away from the MMCSS thread and whether a real device thread sees it.

# Checkpoints
1. Gap recorder in the soak (allocation-free, test-only): for each block with late start > 2 ms record the wall time, the CPU the thread ran on before/after (GetCurrentProcessorNumber) and the thread's cycle time delta (QueryThreadCycleTime) across the gap (cycles ~0 = preempted, not running). Done when: a 10 min @64 run prints a SOAKGAP table and the doc states preempted vs running-but-late.
2. Affinity A/B @64, 600 s each, quiet PC: (a) default, (b) audio thread pinned to the last logical core (SetThreadIdealProcessor / affinity), (c) pinned away from core 0 (where most DPCs land). Done when: misses/overruns/worst stall for each in the benchmarks doc.
3. Only if one variant is clearly better (<= 1/3 of the default's misses in 600 s): run 1 h @64 with it; default the soak to it only if 128+ results do not change (soak:rt x1, test:rt ALL PASSED). Otherwise record "cause outside the process (DPC/ISR); bar not reachable with a timer stand-in on this PC".
4. Real 64-frame device: if a device offering 64 frames is the default output, `npm run soak:rt:device` (600 s, then soak:rt:device:1h if clean). Else "untested: device offers only ..." (exclusive 144..704 / shared 480 on the Odyssey G95SC as of 2026-11-09).
5. Report + log; full npm test + test:native.

# Quiet PC
Soaks only on a quiet PC: create planning/QUIET, wait for planning/LANE-B-IDLE, run, then end quiet mode (move planning/QUIET to planning/_to_delete/, or list it under "Manager: delete" if moving is refused). A contaminated run is reported, never used as the verdict.

# Manager decisions (already made)
- Pass bar stays: 64 frames <= 10 misses/h, 0 overruns; never loosened. 128 frames already met (0/0 in 1 h).
- No engine/render-path change: the engine is not the cause (busy <= 87 us of 1333 us in every recorded stall).
- 64-frame soak default is timer + spin 3/4 of the period for periods < 2 ms (1000 us at 64); 128+ keep min(2 ms, period/4). `pacer=event` stays an option (measured no better).
- A 240 s run does not predict the hour: any default change needs a 1 h quiet run.
- Real-device 144-frame WASAPI exclusive: 0 xruns / 0 overruns in 600 s (2026-11-09); a 64-frame real-device verdict stays untested until such a device exists.

## Platform fit
- Reuses: rt_test soak modes, RtThread.h helpers, audioRtDeviceSoak.test.ts
- Registers: none
- Specialised: Windows-only APIs behind #ifdef _WIN32
- Tests: soak results in benchmarks doc
- New shared pattern?: no
- Workflow: music
- Priority tier: n/a
- Map: native audio rows
- Deviations from the board: none

## Manager 2026-11-09 20:55
Wrap up NOW: no more soaks in this task (no QUIET). Commit what is done, record findings, and put any remaining 64-frame work into ONE follow-up file for 1.6.10 (ASIO real-device testing, task 3513). The replanning program (3462a) is next in lane A and is the owner's priority.
