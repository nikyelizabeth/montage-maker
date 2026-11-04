# DAW audio service: supervisor, protocol, packaging (task DAW-B1a, 1.6.5)

Status: **supervisor + protocol (B1a) and the native service (B1b) exist.** `native/audio-service/` (C++17, JUCE 9.0.5) builds with `npm run build:native` and speaks protocol v1: hello, ping, getState (WASAPI device names and defaults), selfTest (enumeration only, no tone), shutdown. It opens no audio device yet (device setup is DAW-B2). `npm run test:native` runs the real binary (start, ping, devices, clean shutdown, restart after kill); `npm test` still uses the labelled Node stub (`test/fixtures/audio-service-stub.mjs`), which is never the engine. `nativeServiceOptions()` in `audioService.ts` returns the real binary's options (arg `--headless`) or null when it is absent. Nothing in the app starts the service yet; `musicStudio` stays off.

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
