## STATE (updated 2026-11-18T23:20Z by claude-opus)
Last commit: e751d2f12 HW-SCARLETT-2g-a7-soak: 1 h A7 soak shared 441 Output R -> Input 2 PASS
Done: cp1+cp2 (7a65b5087, 2e), cp3 xrun filter (a9f767b63, 2f), cp4 round-trip input picker (caf081f46 + 143cd6d8f), cp5 1 h A7 soak PASS (e751d2f12, 2g). Re-promoted task: nothing left to do.
Next action: none; task done.
Failing: none
Files in progress (uncommitted): none of mine (pre-existing dirty planning/ paths left untouched)

Status: done
Agents: claude-opus
Overlap-ok: yes (manager 15:07: hardware soak, owner present now; lane B unmerged work is renderer/music-video)
Model: opus
Id: HW-SCARLETT-2e-exclusive-period-clamp-soak
Release: 1.6.11 (hardware evidence + engine fix)
Lane: A
Size: medium
Depends: HW-SCARLETT-2d-fix-exclusive-period-and-a5
Owns: native/audio-service/src/Main.cpp (device open / xrun counter / measureRoundTrip only), src/main/audioDevices.ts, src/renderer/src/components/music/AudioDeviceSetup.tsx (input picker only), test/audio*.test.ts, test/native/audioServiceV2.test.ts, planning/reports/HW-SCARLETT-2e*.md, planning/hw-results/**, planning/app/checks/hw-scarlett-wasapi-sweep.mjs
Must-not-touch: drivers, Focusrite Control settings, RT callback path, ASIO

# Goal
Finish the remainder of HW-SCARLETT-2d (cp3 done: inputChannel in measureRoundTrip, A5 measured shared 441 = 216.49 ms, exclusive 2048 = 270.91 ms, report planning/reports/HW-SCARLETT-2d-fix-exclusive-period-and-a5.md).

# Checkpoints
1. Log callback timestamps in WASAPI exclusive (frames per callback, interval) at 132/512/2048 and read IAudioClient GetDevicePeriod / JUCE min buffer; done when the report states the device minimum period with evidence (hw-results json).
2. Clamp/offer exclusive buffers >= the device minimum (UI and listDevices); done when a unit/native test shows buffers below it are not offered and a hardware run shows 2048 still runs real time on the Solo.
3. Shared-mode xrun counter fires ~15/s with no frames lost: count only real underflows; done when a 60 s shared 441 run shows xruns 0 and a forced underflow (test hook) still counts.
4. Round-trip UI/IPC picks the input channel (default 1; remembered per device); done when `audio:measureRoundTrip` passes it through and a test covers it.
5. A7 1 h soak shared 441 with loopback in QUIET + LANE-B-IDLE (planning/hw.ps1 soak mode, runner-owned background); FINISHED in QUIET; move planning/QUIET to planning/_to_delete/ at the end.

# Manager decisions already made
- 44.1 kHz only; no ASIO; contaminated runs invalid; gain/INST are the owner's settings; never touch Focusrite Control or drivers; the Output R -> Input 2 loopback is plugged in (owner 2026-11-13). Run a5 with `MM_RT_INPUT=2` (default 2 in the script).

## Manager 2026-11-18 14:57
Owner said at 14:55 PT the Scarlett is plugged in again and is present. Owner-attended run approved now. Never change device settings, gain, INST, Focusrite Control or drivers. Test windows on desktops 2-4.
Owner confirmed 14:58 PT: Output R -> Input 2 loopback cable is still plugged in.
