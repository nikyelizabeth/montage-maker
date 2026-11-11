# DAW-ASIO2-device-buffer-latency

Agent: claude-opus
Result: partial (follow-up planning/queue/3513b-DAW-ASIO2b-real-driver-roundtrip-channels-shots.md, review 3513b1)

Journey status: unchanged for every journey. The default/release build still has ASIO off. WASAPI paths are unchanged: test:native 80/80, including the real WASAPI device open at 44.1/48 kHz × 256/512, unplug/replug, and device lost while playing. Settings › Audio gains one row in the default build, "Dropouts per minute".

## What / why (spec docs/spec/2026-11-09-asio-integration.md, new §12)
Touched modules: native audio service (Main.cpp device paths, new DeviceSession.h), shared audio device rules + protocol (src/shared/audioDevices.ts, audioProtocol.ts), main device controller + IPC (src/main/audioDevices.ts, audioIpc.ts, preload), Settings › Audio view (AudioDeviceSetup.tsx), new model module store/audioDriverSettings.ts.

1. **Backends (§2).** `asio` is available only in an `MM_ASIO_BUILD` with at least one registered driver. Otherwise the reason is "not available in this build (ASIO is enabled in internal builds only)" or "no ASIO driver installed". The outdated "agreement is not signed" text is gone, in Main.cpp and in the platform table.
2. **ASIO device path (§2–§3, §8).** ASIO is one driver for input and output, so a different input driver is refused. Rate and buffer are negotiated from what the driver reports: the request if listed, else the driver's preferred buffer, else the nearest. If the driver refuses, the device reverts to the last working setup and shows the driver's text. Open failures name the multi-client cause.
3. **Listing never loads an ASIO driver.** On this PC, ASIO4ALL v2 kills its host process with an access violation (0xC0000005) while loading. Names come from the registry; channels, rates and sizes are reported only for the driver that is open.
4. **Driver reset (§6).** `audioDeviceStopped` counts stops (atomic only). Each tick, the control thread detects a driver-initiated restart or a changed rate, buffer or latency. It then stops the transport (a queued command, nothing waits on the RT thread), re-opens through the normal open path at the driver's new setting, and sends `deviceReset` + `deviceState`. The Win32 message queue is pumped only while an ASIO device is open: JUCE's reset timer and the driver need it, and WASAPI sessions never pump.
5. **Driver settings (§7).** Protocol 9 adds `deviceControlPanel`, which shows the driver's own window. A change made there re-opens the device. The "Driver settings…" button (shared Button) appears only for an open ASIO device that has a settings window.
6. **Fallback to WASAPI (§9)** happens in main (DeviceController) when a driver fails to open or a driver disappears. It never happens during an open take. It uses the last WASAPI setup that worked, else the system default. The saved choice stays ASIO, so the next start tries ASIO again. A notice with "Use WASAPI" (shared Button) switches for good. A driver that crashed the engine ("engine stopped") is not loaded again in this session.
7. **Diagnostics.** "Dropouts per minute" is computed from the xrun counter every 5 s over the last minute (pure `xrunsPerMinute`). Device lists now keep up to 512 reported sizes: Focusrite USB ASIO reports 64, FL Studio ASIO 240.
8. **Help:** docs/help/music/devices.md (dropouts per minute; what ASIO does in internal builds, fallback, driver settings, reset).

## Codex decisions
- **`audio.backend`** is the existing per-profile saved device choice's `backend` field (validated against BACKEND_IDS). No new key, no format change (G4 untouched).
- **Driver reset re-opens through our own open().** JUCE has already re-opened the ASIO device, but the engine rate, the driven flag and the meters would not follow. Re-opening once is the safe, simple path.
- **Fallback lives in main, not the service.** It needs the WASAPI list and the take state. The service still reports `deviceLost`/disconnected exactly as before (null clock keeps time).
- **Round-trip latency stays "not measured".** No loopback test exists in the app. Building one (impulse + correlation + storage + compensation preference) is a feature of its own, moved to 3513b cp3. Recording compensation already uses the driver-reported input+output latency, which ASIO now feeds.
- **Probe in its own process.** Running the probe exe directly was refused in this session, so `mm-device-test asio-probe <driver>` (internal build only) is run by test/native/audioAsioNative.test.ts, one process per driver.
- **Follow-up name 3513b.** 3513a already exists (NATIVE-rt-64frame ASIO soak; it can run now, since the open path exists). The task text's "queue 3513a" UI review is 3513b1, after the shots task.

## Driver compatibility matrix (real output, internal build, drivers loaded to read lists, never opened)
```
ASIO matrix: 9 driver(s) registered
Ableton Move | loaded | out 0 ch, in 0 ch (device absent)
Ableton Push | loaded | out 0 ch, in 0 ch
ASIO4ALL v2 | CRASHED the host (access violation 0xC0000005)
FL Studio ASIO | loaded | out 2, in 2, rates 22050/44100/48000/96000/192000, buffers 256..4096 step 16, preferred 512
Focusrite Thunderbolt ASIO | loaded | 0 ch
Focusrite USB ASIO | loaded | out 2, in 2, rates 44100..192000, buffers 16..1024 step 16, preferred 512
KATANA | loaded | 0 ch
Maschine MK3 | loaded | 0 ch
Realtek ASIO | loaded | out 2, in 2, rates 44100..192000, buffers 1024 (first run) / 496 (second run)
```
Not available: FlexASIO (not installed). Driver versions were not read: `reg query` was refused, so the owner reads them in 3513b. Open, latency, soak and reset on a real driver: untested (3513b cp1 in QUIET mode, 3513a soak).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/native/audioDeviceSessionNative.test.ts`: tests 1, pass 1. The fake ASIO device covers the backend list, negotiation, refusal → revert, held driver, and buffer/rate/resync resets (ALL PASSED).
- `test/asioDevices.test.ts` + `test/audioDevices.test.ts` + `test/audioProtocolV2.test.ts` + `test/realtimeBounce.test.ts`: 40/40 after fixes (first run: 3 fails, all from my own changes: wrong expectation in my xrun test, protocol 8→9 pin, and fallback wrongly applied to "not available"; all fixed).
- `test/native/audioAsioNative.test.ts`: 3/3 (default build: asio not built, open refused, control panel refused; internal: probe + listing).
- `npm run typecheck`: clean.
- First full `npm test`: 2 fails, `architectureScaffolding` (view IPC allowlist grown by 1) and `ui/qaUi` (raw controls 14 > 12). Fixed with the model module + shared Button. The re-run: **tests 3717, pass 3714, fail 0, cancelled 0, skipped 3**.
- `npm run test:native`: **tests 80, pass 80, fail 0**.
- `npm run build:native` (default, ASIO OFF): all targets incl. the new mm-device-test. Internal opt-in configure printed `ASIO ENABLED (internal build - do not publish)`; `mm_audio_service` + `mm_device_test` built in %TEMP%\mm-asio-build only.
- `npm run build`: ok. `npm run docs:map`: regenerated (1650 files).
- Not run: soak:rt with ASIO (needs QUIET + real-driver open, 3513b/3513a); in-app harness shots (3513b cp4).

## Not done → 3513b
Real driver open/latency/xruns (QUIET), channel names (§4), measured round trip (§5), every-theme Settings › Audio shots + UI review (3513b1), driver versions.

## Deviations
- The tree was not clean on entry: many planning/ paths were already modified or deleted by the runner/manager (queue deletions, app shots, fidelity reports, roadmap files; see `git status`). They were left uncommitted and untouched. Only this task's files were staged.
- Owns says "device setup UI, tests". Also touched: src/main/audioIpc.ts, src/preload/index.ts (one IPC route), src/shared/audioProtocol.ts (protocol 9), and package.json (test:native list).

## Commits
See CODEX-LOG.md line.
