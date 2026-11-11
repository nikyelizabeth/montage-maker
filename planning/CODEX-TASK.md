## STATE (updated 2026-11-11T00:00 by claude-opus)
Last commit: (this commit) DAW-ASIO2c cp3 (cp1 = b47aab03, cp2 = 420b4fe4). cp3 note: latencyIndicator(report, measured) done + tested; passing the stored row from RecordInputs.tsx (outside Owns) is a follow-up
Done: cp1 (native measureRoundTrip v10 + null loopback hook, exact 0/37/480); cp2 (DeviceController.measureRoundTrip, profile app file `audioroundtrips`, IPC audio:measureRoundTrip, setup reply carries roundTrips); cp5 native+TS validation part (outputChannelStart, outputPair mask, fake-device test)
Next action: cp3 compensation source in recording.ts (Measured/Reported label), cp4 UI, cp5 UI select
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-ASIO2c-roundtrip-action-and-channel-choice
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-ASIO2b-real-driver-roundtrip-channels-shots (3513b, done as partial: report planning/reports/DAW-ASIO2b-real-driver-roundtrip-channels-shots.md)
Owns: native/audio-service/src/Main.cpp (device/null-device paths only), native/audio-service/src/DeviceSession.h, native/audio-service/test/device_test.cpp, src/shared/audioProtocol.ts (one new request), src/shared/audioDevices.ts, src/shared/audioRoundTrip.ts, src/shared/music/recording.ts (compensation source only), src/main/audioDevices.ts, src/main/audioIpc.ts + src/preload/index.ts (one route), src/renderer/src/components/music/AudioDeviceSetup.tsx, test/audioRoundTrip.test.ts, test/asioDevices.test.ts, test/recording.test.ts, test/audioProtocolV2.test.ts, test/native/audioAsioNative.test.ts, test/native/audioServiceV2.test.ts, docs/spec/2026-11-09-asio-integration.md, docs/help/music/devices.md (+ images), planning/app/checks, planning/reports
Must-not-touch: WASAPI open path behaviour (parity), RtEngine render path, release/publish scripts, saved PROJECT format (G4), release builds' JUCE_ASIO=0
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/audioRoundTrip.test.ts test/asioDevices.test.ts test/recording.test.ts test/audioProtocolV2.test.ts; test/native/audioServiceV2.test.ts + audioAsioNative.test.ts + audioDeviceSessionNative.test.ts; full npm test + npm run test:native + npm run build before the last commit

# Goal
Finish spec Â§5 (measured round trip as a real action) and the Â§4 channel CHOICE that DAW-ASIO2b left as facts only. Internal ASIO stays internal (planning/legal/ASIO-STATUS.md).

# Checkpoints
1. Native capture request (protocol 10, `measureRoundTrip`, no fields): with an open device (any backend) the service plays `makeImpulse()` (same 64-sample pattern as src/shared/audioRoundTrip.ts; put the pattern in one place native can read, e.g. a constant table checked by a test) on output 1+2 once, records input channel 1 for impulse + 1 s, and replies with the recorded samples (float, max 1 s + 4096 frames at the open rate) or an error. RT thread: only lock-free writes into a preallocated buffer; no IPC/disk/locks on the audio thread. Done when: test/native/audioServiceV2.test.ts (null device with a test-hook injected loopback delay, e.g. `--test-hooks` + `loopbackDelayFrames` on openNullDevice) gets the recording back and `findRoundTrip` measures exactly the injected delay (0, 37, 480); without the hook the null device returns silence â†’ "no loopback signal found".
2. Main + storage: `audio:measureRoundTrip` runs the request, calls `findRoundTrip`, stores with `storeRoundTrip` in the PROFILE's app settings (key `audio.roundTrips`, normalized with `normalizeRoundTrips`; settings field, not project format) keyed by backend + driver + buffer + rate; failure stores nothing. Never during an open take (refuse with a clear message). Done when: a DeviceController test with a scripted service stores on success, stores nothing on "no loopback", refuses during a take.
3. Compensation: recording uses `compensationSource(findMeasured(...), reported)`; latencyIndicator label shows "Measured" or "Reported". Done when: test/recording.test.ts covers both + none.
4. UI: Settings â€º Audio "Round-trip latency" row shows "Measured: X ms (date)" or "Reported: X ms" or "not measured"; secondary-tier button "Measure round tripâ€¦" (shared Button) with a short ? popover: "Connect output 1 to input 1 with a cable, turn monitoring off, then measure." Error text "No loopback signal found. Connect output 1 to input 1 and try again." Done when: harness check (extend planning/app/checks/asio2b-audio-settings.mjs) clicks it on the null/WASAPI device, sees the honest no-loopback message, every theme at 1366x768 shot and read.
5. Channel choice (Â§4): `openDevice` optional `outputChannelStart` (even index, ASIO only, < channel count) and saved-choice field of the same name (per profile, validated; absent = 0); Settings â€º Audio "Output channels" becomes a shared Select of stereo pairs from the open driver's names (default first pair). Inputs stay "all inputs open, first input = recording default". Done when: fake-device native test opens the chosen pair (active output bitmask), TS validation test refuses odd/out-of-range values, WASAPI unchanged (parity test).
6. Real hardware: if the owner connected a loopback cable on the Scarlett Solo 3rd gen, run the measurement in QUIET mode via a new `npm run test:asio:real` variant; else write "untested (no loopback cable)" in the matrix. Report + log; queue the UI review `3513ba1-UIREVIEW-DAW-ASIO2c-settings-audio.md` (template planning/templates/UIREVIEW-TEMPLATE.md).

# Manager decisions (already made in DAW-ASIO2b)
- Correlation, storage and the Measured-over-Reported rule are pure and tested (src/shared/audioRoundTrip.ts, test/audioRoundTrip.test.ts 5/5): reuse them, do not re-implement.
- Round-trip results live in the profile's settings (not the project): no G4 format change.
- Channel names exist only for the OPEN ASIO driver (listing never loads a driver: ASIO4ALL v2 crashes its host).
- The ASIO test-hook preview (`Preview ASIO state`, AudioSetupPage test page only) is renderer-only and stays test-only.
- Real Focusrite USB ASIO baseline (DAW-ASIO2b, QUIET): 44100 Hz / 512 frames, reported 24.1 + 24.1 ms, 0 xruns in 60 s. Never change the driver's rate/buffer in tests; open at its current setting.
- Agents cannot move files: a QUIET file is ended by writing "ENDED" into it and listing it under "Manager: move" in the report.

# Platform fit
Reuses: shared Button/Select/popover, audioRoundTrip.ts, DeviceController, protocol validators. Registers: none new (Measure is a secondary-tier action inside Settings â€º Audio; if a command is added, register it in src/shared/commands.ts). Specialised: none. New shared pattern: no.
