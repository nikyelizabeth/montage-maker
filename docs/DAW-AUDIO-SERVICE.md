# DAW audio service: supervisor, protocol, packaging (task DAW-B1a, 1.6.5)

Status: **supervisor + protocol (B1a) and the native service (B1b) exist.** `native/audio-service/` (C++17, JUCE 9.0.5) builds with `npm run build:native` and speaks protocol v1: hello, ping, getState (WASAPI device names and defaults), selfTest (enumeration only, no tone), shutdown. Device open/close, test tone and disconnect recovery were added by DAW-B2 (see below). `npm run test:native` runs the real binary (start, ping, devices, clean shutdown, restart after kill); `npm test` still uses the labelled Node stub (`test/fixtures/audio-service-stub.mjs`), which is never the engine. `nativeServiceOptions()` in `audioService.ts` returns the real binary's options (arg `--headless`) or null when it is absent. Nothing in the app starts the service yet; `musicStudio` stays off.

## Device setup (DAW-B2)
- Requests (same protocol v1, additive): `listBackends`, `listDevices{backend}`, `openDevice{backend,outputId,inputId?,sampleRate,bufferFrames}`, `closeDevice`, `getDeviceState`, `testTone{on}`, and `debugUnplug{plugged}` (only when the service is started with `--test-hooks`, which main passes only under `testHooksOn`). Event `deviceState` (open / closed / disconnected, xruns, latency, rate change) and `meters` (`outputPeak`, `inputPeak`, 100 ms). Unsupported combinations return an error reply with a reason.
- One thread serves the pipe and the device watchdog (the read loop polls with `PeekNamedPipe`); the audio callback only updates atomics. Disconnect = a device error or the output vanishing from a 1 s rescan: the device is stopped and closed, the choice is remembered, the state event is sent, and the service reopens it when it reappears.
- Findings on real hardware (WASAPI shared): the buffer size request is ignored by the driver (always the 10 ms engine period, 480 frames at 48 kHz); the UI shows the actual value. Reported output latency about 10 ms. The device only lists its mix-format rate.
- Main: `src/main/audioDevices.ts` (`DeviceController`, Electron-free, validates input, caches lists), `src/main/audioIpc.ts` (`audio:*` channels, editor only, refused unless `musicStudio` or the test hooks are on). Saved choice: `audiodevices` app file (per profile, encrypted with the profile data). Pure rules: `src/shared/audioDevices.ts`.
- UI: `components/music/AudioDeviceSetup.tsx`, self-contained (no window assumptions). Reached today only through the test host `MM_TEST_GALLERY=audio` (`planning/app/start.ps1 -Fresh -Hooks -Gallery audio`). There is no docking registry in the code yet, so it is not registered as a detachable panel; that waits for the Music Studio shell.

## Pieces
- `src/shared/audioProtocol.ts`: version 1, frames = u32 LE length (type byte + payload), type 0 JSON (max 64 KiB), type 1 binary PCM (reserved, max 4 MiB). Validators reject unknown types/fields, bad ids, NaN/Infinity, deep nesting.
- `src/main/audioService.ts`: `AudioService` (lazy `ensureStarted`, `request`, `stop`), `getAudioService` / `stopAudioService` singleton. Random per-launch pipe name; the service connects as a client with `--pipe <name>`. Env allow-list `SystemRoot, PATH, TEMP, TMP`; constant args. Restart: backoff 200 ms x 2^n, max 3 in 30 s, then `unavailable`. Ping every 2 s, 1.5 s timeout.
- Wired in `index.ts`: `stopAudioService()` on shutdown/quit/logout and on the profile-lock hook. Nothing starts it yet (a music workspace will, behind `musicStudio`); no renderer IPC exists yet, a later task adds a status channel through `guardedHandle`.

## Open for the native binary
- Pipe ACL (current user only) is not yet set explicitly; the native side should create/verify it, or main switches to creating the pipe with a restrictive security descriptor. Decide with the C++ task.
- The native side re-implements the validators by hand in `Main.cpp` (same rules as `validateRequest`; shared schema still to pick). It accepts only a pipe name starting `\\.\pipe\mm-audio-`.
- Start by hand (once built): `mm-audio-service.exe --headless --pipe \\.\pipe\<name>`; the pipe must be created by a listener first (the supervisor, or a test script).

## Packaging plan (planned, untested)
- Windows: electron-builder `extraResources` copies `native/audio-service/build/Release/mm-audio-service.exe` to `resources/audio-service/`; located by `serviceBinaryPath(process.resourcesPath)`; signed with the app in the same signing step. If absent, the app runs and video features are unaffected.
- macOS / Linux: CMake build on a runner, Unix socket in `os.tmpdir()`, same layout. **Planned, untested.**
