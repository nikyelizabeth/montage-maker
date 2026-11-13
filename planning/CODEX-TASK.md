## STATE (updated 2026-11-13 by Claude, session 3: LNK1104 gone, build:native ok)
Last commit: see git log (cp3 code commit by Claude)
Done: cp3 CODE (measureRoundTrip `inputChannel`, 1-based default 1: Main.cpp, src/shared/audioProtocol.ts, src/main/audioDevices.ts; audioServiceV2 test 56/56, typecheck ok). cp3 hardware measurement (exclusive 2048 + shared 441 via Output R -> Input 2) NOT yet run.
Next action: run planning/hw.ps1 under HW-LOCK + QUIET: cp3 measurement with inputChannel 2, then cp1 (exclusive period log, GetDevicePeriod), cp2 (clamp offered buffers), cp4 soak (needs a runner-owned background mode). Not wired to UI/IPC yet: audio:measureRoundTrip still uses input 1 from the UI (add a picker when cp3 hardware passes).
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Id: HW-SCARLETT-2d-fix-exclusive-period-and-a5
Release: 1.6.11 (hardware evidence + engine fix)
Lane: A
Size: medium
Depends: HW-SCARLETT-2c-loopback-and-exclusive
Owns: native/audio-service/src/Main.cpp (device open / measureRoundTrip only), test/audio*.test.ts, planning/reports/HW-SCARLETT-2d*.md, planning/hw-results/**, planning/app/checks/hw-scarlett-wasapi-sweep.mjs
Must-not-touch: drivers, Focusrite Control settings, RT callback path, ASIO

# Goal
Follow-up of planning/reports/HW-SCARLETT-2c-loopback-and-exclusive.md. Real-device results decide the engine work (no synthetic-benchmark tuning).

# Checkpoints
1. Log callback timestamps in WASAPI exclusive (frames per callback, interval) at 132/512/2048 and read IAudioClient GetDevicePeriod / JUCE min buffer; done when the report states the device minimum period with evidence.
2. Clamp/offer exclusive buffers >= the device minimum (UI and listDevices); done when a test shows buffers below it are not offered and 2048 still runs real time on the Solo.
3. measureRoundTrip gets an input channel parameter (default 1) so A5 works with the Output R -> Input 2 cable; done when latency/correlation is measured at exclusive 2048 and shared 441.
4. A7 1 h soak shared 441 with loopback in a session that can wait (script mode `a7 3600`), QUIET + LANE-B-IDLE, FINISHED in QUIET.

# Manager decisions already made
- 44.1 kHz only; no ASIO; contaminated runs invalid; gain/INST are the owner's settings; the shared-mode xrun counter meaning (~15/s healthy) is clarified in the same task.

## Manager 2026-11-11 16:15
Priority: next audio task after 1.6.9. Model opus (native). Also include: (1) the shared-mode xrun counter fires ~15/s while no frames are lost â€” fix the counter so it only counts real underflows, (2) the round-trip latency measurement must let the user pick the input channel (the owner's loopback is Output R -> Input 2), (3) then run the 1 h shared soak through the runner-owned background mode (see planning/hw.ps1) instead of a foreground agent wait.


## Runner 2026-11-11T17:05:54: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 2026-11-11 18:47
Uncommitted WIP from this task (measureRoundTrip inputChannel) was blocking dev builds in lane A. Saved to planning/spikes/scarlett-2d-wip/Main.cpp.wip and .diff, and native/audio-service/src/Main.cpp was restored to the committed version. Re-apply the diff when this task resumes.

## Manager 2026-11-12 00:15 PT
Owner: Scarlett Solo is plugged in (RIGHT output -> input 2 loopback) and ready; run this right AFTER 1.6.10 is published. Manager re-queues it then (HW-SCARLETT-2d first, then this 64-frame trace). Re-apply the WIP from planning/spikes/scarlett-2d-wip/Main.cpp.diff by hand (Main.cpp in lane A is LF; do not paste CRLF). Hardware runs under HW-LOCK with QUIET (lanes B/C idle) for clean numbers. Do not change hardware settings or Focusrite Control.

## Manager 2026-11-12 04:10 PT
Owner will update the NVIDIA driver in the morning. Do NOT start this hardware run until the owner confirms the driver update is done and the runners are restarted (DPC/latency numbers must reflect the new driver).

## Manager 2026-11-12 04:21 PT
Owner: do NOT wait for the driver update (overrides the 04:10 note). Run right after 1.6.10 is published. Record the NVIDIA driver version in the report so a later re-run after the update can be compared.

## Manager 2026-11-12 18:03 PT
Owner is unplugging the Scarlett. Do NOT queue this until the owner says it is plugged back in (right out -> input 2 loopback).

## Manager 2026-11-13 13:50: OWNER CONFIRMED the Scarlett is plugged in. Re-queued. Before build:native, make sure no app/harness/soak is running mm-audio-service.exe from this checkout (the runner runs one lane-A session at a time; if LNK1104 recurs, write waiting and name the blocker). Check git status first: the earlier uncommitted Main.cpp inputChannel change may be gone or already committed. Never change device settings or Focusrite Control; use planning/hw.ps1 + the hardware lock.
