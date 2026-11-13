## STATE (updated 2026-11-13 by Claude)
Last commit: HW-SCARLETT-2f cp1 xrun filter (cp2 = 143cd6d8f)
Done: cp1 (mmxrun::Filter in XrunFilter.h used for wasapi-shared; hardware 60 s shared 441: xruns 739 -> 0, recDropped 0, recGaps 0; mm-xrun-test + test/xrunFilterNative.test.ts pass), cp2 (input picker)
Next action: cp3 only: 1 h A7 soak is runner-owned (cannot run inside a 10 min Bash call); follow-up queue file 3499ulc.
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: opus
Id: HW-SCARLETT-2f-xrun-counter-input-picker-soak
Release: 1.6.11 (hardware evidence + engine fix)
Lane: A
Size: medium
Depends: HW-SCARLETT-2e-exclusive-period-clamp-soak
Owns: native/audio-service/src/Main.cpp (xrun counter only), src/main/audioDevices.ts, src/renderer/src/components/music/AudioDeviceSetup.tsx (input picker only), test/audio*.test.ts, test/native/audioServiceV2.test.ts, planning/reports/HW-SCARLETT-2f*.md, planning/hw-results/**, planning/app/checks/hw-scarlett-wasapi-sweep.mjs
Must-not-touch: drivers, Focusrite Control settings, RT callback path, ASIO

# Goal
Remainder of HW-SCARLETT-2e (cp1 + cp2 done, see planning/reports/HW-SCARLETT-2e-exclusive-period-clamp-soak.md).

# Checkpoints
1. Shared-mode xrun counter fires ~15/s with no frames lost: count only real underflows (JUCE getXRunCount in the shared-mode engine stats); done when a 60 s shared 441 run (`hw.ps1 check ... a2 60 wasapi-shared 441`) shows xruns 0 and a forced underflow (test hook) still counts.
2. Round-trip UI picks the input channel (default 1; remembered per device); `audio:measureRoundTrip` already carries `inputChannel` (2d cp3); done when the UI passes it and a test covers the picker state.
3. A7 1 h soak shared 441 with loopback in QUIET + LANE-B-IDLE (`hw.ps1 soak mode a7`, runner-owned background); write FINISHED into planning/QUIET (agents cannot remove it).

# Manager decisions already made
- 44.1 kHz only; no ASIO; contaminated runs invalid; never touch Focusrite Control or drivers; Output R -> Input 2 loopback is plugged in (MM_RT_INPUT=2 default in the script). Exclusive clamp for Focusrite is 1152 frames (2e cp2).
