## STATE (updated 2026-11-11 by claude-opus)
Last commit: 5e76825d NATIVE-rt-64frame-asio-device-and-dpc-trace: waiting (session 1)
Done: none (waiting twice: 3513 partial, real ASIO driver open is queue/3513b, still queued on 2026-11-11 session 2)
Next action: after 3513b is done, run checkpoint 1 (ASIO 64-frame soak on Scarlett Solo 3rd gen, QUIET mode).
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: NATIVE-rt-64frame-asio-device-and-dpc-trace
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: medium
Depends: DAW-ASIO2-device-buffer-latency (3513), NATIVE-rt-64frame-preemption-gaps (done, report planning/reports/NATIVE-rt-64frame-preemption-gaps.md)
Owns: native/audio-service/test/rt_test.cpp, test/native/audioRtDeviceSoak.test.ts, package.json (scripts only), docs/benchmarks/pro-readiness-1.6.10.md (new) or docs/benchmarks/pro-readiness-1.6.9.md, planning/reports
Must-not-touch: RtEngine render path, export pipeline output (render hashes identical), IPC protocol, UI, release builds' JUCE_ASIO=0 (no ASIO-enabled build is published or shared)
Tests: npm run typecheck, npm run test:rt; npm run test:native before the last commit

# Goal
Parent result (1.6.9): with the timer stand-in the 64-frame soak cannot reach <= 10 misses/h on this PC. The `gaps` recorder shows every > 2 ms gap is **wake-late**: the MMCSS thread is blocked and dispatched 3-9 ms after its timer expires (never preempted while running); pinning to one CPU made it worse (59 vs 1 miss in 600 s), excluding CPU 0 did not help (6). Get the real verdict on a real 64-frame device path (ASIO, from 3513) and, only if that also misses, identify the DPC/ISR source.

# Checkpoints
1. Real-device 64 frames via ASIO (internal build with MM_ASIO_SDK_DIR, only after 3513 is done; WASAPI stays supported): if an ASIO/USB device offering 64 frames is present, run the device soak at 64 frames for 600 s, then 1 h if clean. Done when: device, driver, frames, xruns, overruns, CPU peak in the benchmarks doc, or "untested: no device offering 64 frames" with the device list.
2. Only if the real device misses > 10/h (or no device exists): kernel trace with the inbox Windows Performance Recorder (`wpr`, no installs) during a 600 s `soak:rt:buf -- 600 64 gaps` run, CPU usage (precise) + DPC/ISR profile; correlate the SOAKGAP wall times with the longest DPC/ISR on the waking CPU. If wpr is refused/unavailable in agent sessions: record "untested" and stop this checkpoint. Done when: the top DPC/ISR modules at the gap times are named in the doc (or "untested" with reason).
3. Report + log; test:rt ALL PASSED, test:native.

# Quiet PC
Soaks only on a quiet PC (create planning/QUIET, wait for planning/LANE-B-IDLE, end quiet mode afterwards; list QUIET under "Manager: delete" if moving is refused). A contaminated run is reported, never used as the verdict.

# Manager decisions (already made)
- Pass bar stays: 64 frames <= 10 misses/h, 0 overruns; never loosened. 128 frames already met (0/0 in 1 h).
- No engine/render-path change: engine busy <= 101 us in every recorded stall; all gaps are scheduling (wake-late).
- Soak default unchanged: no affinity pinning (`affinity=last|not0` stay as options; neither was <= 1/3 of the default's misses). Spin margin stays 3/4 period under 2 ms.
- Timer stand-in verdict (1.6.9): cause outside the process (DPC/ISR / timer-interrupt delivery); bar not reachable with a timer stand-in on this PC. Do not repeat timer/affinity soaks.
- Never install software, buy hardware or publish an ASIO-enabled build; a missing device = "untested", logged for the owner.

## Platform fit
- Reuses: rt_test soak `gaps` recorder, audioRtDeviceSoak.test.ts, ASIO device path from 3512/3513
- Registers: none
- Specialised: Windows-only
- Tests: soak results in benchmarks doc
- New shared pattern?: no
- Workflow: music
- Priority tier: n/a
- Map: native audio rows
- Deviations from the board: none

## Manager 2026-11-09 23:05
Real device: the owner's Focusrite Scarlett Solo (3rd gen) (see docs/hardware/scarlett-solo-3rd-gen.md from 3462i0 and planning/reports/HW-SCARLETT-TEST-PLAN.md from 3488). Checkpoint 1 runs on it via ASIO (and WASAPI exclusive for comparison). Real-device result decides; no engine change for synthetic numbers.
