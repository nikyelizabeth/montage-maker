## STATE (updated 2026-11-18T16:30-08:00 by claude-opus)
Last commit: 253309245 HW-SCARLETT-2e re-promoted: already done (...)
Done: cp1 a9f767b63, cp2 143cd6d8f, cp3 e751d2f12 (1 h A7 soak PASS, via HW-SCARLETT-2g)
Next action: none; task done. Help text/shot for the Record input picker queued as planning/queue/3499ulbb-HELP-round-trip-input-picker.md.
Failing: none
Files in progress (uncommitted): none (pre-existing dirty shots/queue deletions not mine, left untouched)

Status: done
Output: a9f767b63, 143cd6d8f, e751d2f12 + this closing commit
Agents: claude-opus
Overlap-ok: yes (manager 15:07: hardware soak, owner present now; lane B unmerged work is renderer/music-video)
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

## Manager 2026-11-18 14:57
Owner said at 14:55 PT the Scarlett is plugged in again and is present. Owner-attended run approved now. Never change device settings, gain, INST, Focusrite Control or drivers. Test windows on desktops 2-4.
Owner confirmed 14:58 PT: Output R -> Input 2 loopback cable is still plugged in.
