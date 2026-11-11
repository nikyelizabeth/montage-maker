## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) DAW-ASIO2b cp1 real driver; before: 5ba5cd91 cp2 + cp3 pure
Done: cp1 (Focusrite USB ASIO real open 44100/512, 24.1+24.1 ms reported, 0 xruns/60 s; `npm run test:asio:real`), cp2 (channel names native + TS + Settings facts rows), cp3 pure (src/shared/audioRoundTrip.ts + test 5/5)
Next action: cp4 Settings > Audio shots (7 themes x 1366/1440, WASAPI + test-hook ASIO fallback state) -> follow-up file; cp3 in-app action (native impulse capture + null-device injected delay + UI "Measured"/"Reported") -> follow-up; report + log. planning/QUIET marked ENDED (agent cannot move it: manager move).
Failing: none
Files in progress (uncommitted): none of this task's (runner's planning/ paths stay dirty, not ours)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-ASIO2b-real-driver-roundtrip-channels-shots
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-ASIO2-device-buffer-latency (3513, partial: report planning/reports/DAW-ASIO2-device-buffer-latency.md)
Owns: native/audio-service/src/DeviceSession.h, native/audio-service/src/Main.cpp (ASIO paths only), native/audio-service/test/device_test.cpp, src/shared/audioDevices.ts, src/main/audioDevices.ts, src/renderer/src/components/music/AudioDeviceSetup.tsx, src/renderer/src/store/audioDriverSettings.ts, test/asioDevices.test.ts, test/native/audioAsioNative.test.ts, docs/spec/2026-11-09-asio-integration.md, docs/help/music/devices.md (+ images), planning/app/checks, planning/reports
Must-not-touch: WASAPI behaviour (parity), release/publish scripts, saved project format (G4), RtEngine render path, release builds' JUCE_ASIO=0
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/asioDevices.test.ts test/native/audioDeviceSessionNative.test.ts test/native/audioAsioNative.test.ts; full npm test + npm run test:native + npm run build before the last commit

# Goal
Finish the parts of DAW-ASIO2 (spec docs/spec/2026-11-09-asio-integration.md Â§4, Â§5, Â§10, Â§11) that need the real driver or UI evidence. Internal only: never publish/share an ASIO build (planning/legal/ASIO-STATUS.md).

# Checkpoints
1. Real driver open (QUIET mode, owner's Focusrite Scarlett Solo 3rd gen, driver "Focusrite USB ASIO"): build the internal service into %TEMP%\mm-asio-build (cmake -DMM_ENABLE_ASIO=ON -DMM_ASIO_SDK_DIR=<repo>/native/third_party/ASIO-SDK_2.3.4_2025-10-15/ASIOSDK/common; never into native/audio-service/build), run test/native/audioAsioNative.test.ts with MM_ASIO_OPEN=1 at the driver's CURRENT rate and preferred buffer (no device-setting change), then add an open/tone/close + 60 s xrun count test. Done when: the matrix row "Focusrite USB ASIO" has opens / reported latency / xruns per minute from a real run, or "untested" with the reason. Driver version: ask the owner or read it from the driver's settings window; never install/change drivers.
2. Channel names (Â§4): listDevices for the OPEN ASIO driver returns input/output channel names (JUCE getInputChannelNames/getOutputChannelNames, max 32, max 64 chars each); Settings â€º Audio shows them for ASIO (shared Select, existing bitmask rules; first two outputs + first input default). Done when: a fake-device native test + a TS parse test pass.
3. Measured round trip (Â§5): an explicit "Measure round tripâ€¦" action (secondary tier) that plays a short impulse, records it through a physical loopback cable the person connects, cross-correlates, and stores the result per profile + backend + driver + buffer + rate; recording compensation prefers it over the reported value; shown as "Measured" vs "Reported". Without a loopback the action reports "no loopback signal found" and stores nothing. Done when: pure correlation/storage tests pass with synthetic delayed impulses (0, 37, 480 samples, noise) and the null-device path measures the injected delay; a real loopback measurement is "untested" unless the owner connects a cable.
4. Shots (Read them): Settings â€º Audio in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast) at 1366x768 and 1440x900 for WASAPI (default build) and, with a test-hook state, the ASIO fallback notice + "Use WASAPI" and "Driver settingsâ€¦" rows. Store under planning/app/shots/asio2b-*.png; help image for the fallback notice. Done when: the shots are listed in the report with a difference table (no board exists for this screen: compare against docs/spec/ux-guidelines.md and the existing Settings â€º Audio).
5. Report + log; queue/3513b1 UI review runs next.

# Manager decisions (already made in DAW-ASIO2)
- Listing NEVER loads an ASIO driver (ASIO4ALL v2 crashes its host with an access violation on load on this PC). Rates/sizes/channels come only from the open driver.
- A driver that crashed the engine is skipped for the rest of the session (in memory only); persisting that across restarts would need a profile setting: not done; decide in this task only if cheap and validated.
- The saved choice stays "asio" after a fallback (spec Â§9); "Use WASAPI" switches for good.
- The Win32 message queue is pumped only while an ASIO device is open (JUCE reset timer + driver); WASAPI sessions never pump.
- `audio.backend` = the existing saved device choice's `backend` field (per profile, validated against BACKEND_IDS); no new setting key.
- Recording compensation already uses the driver-reported input+output latency (src/shared/music/recording.ts); the measured value replaces it only when present.
