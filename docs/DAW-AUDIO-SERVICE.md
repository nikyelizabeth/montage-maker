# DAW audio service: supervisor, protocol, packaging (task DAW-B1a, 1.6.5)

Status: **supervisor + protocol done and tested against a Node STUB. The native service (`native/audio-service/`) is NOT built.** It waits for the toolchain (CMake + MSVC) and for permission to run it in unattended mode. The stub (`test/fixtures/audio-service-stub.mjs`) is never the engine.

## Pieces
- `src/shared/audioProtocol.ts`: version 1, frames = u32 LE length (type byte + payload), type 0 JSON (max 64 KiB), type 1 binary PCM (reserved, max 4 MiB). Validators reject unknown types/fields, bad ids, NaN/Infinity, deep nesting.
- `src/main/audioService.ts`: `AudioService` (lazy `ensureStarted`, `request`, `stop`), `getAudioService` / `stopAudioService` singleton. Random per-launch pipe name; the service connects as a client with `--pipe <name>`. Env allow-list `SystemRoot, PATH, TEMP, TMP`; constant args. Restart: backoff 200 ms x 2^n, max 3 in 30 s, then `unavailable`. Ping every 2 s, 1.5 s timeout.
- Wired in `index.ts`: `stopAudioService()` on shutdown/quit/logout and on the profile-lock hook. Nothing starts it yet (a music workspace will, behind `musicStudio`); no renderer IPC exists yet, a later task adds a status channel through `guardedHandle`.

## Open for the native binary
- Pipe ACL (current user only) is not yet set explicitly; the native side should create/verify it, or main switches to creating the pipe with a restrictive security descriptor. Decide with the C++ task.
- The native side must implement the same validators (shared JSON schema or generated header, still to pick).
- Start by hand (once built): `mm-audio-service.exe --headless --pipe \\.\pipe\<name>`; the pipe must be created by a listener first (the supervisor, or a test script).

## Packaging plan (planned, untested)
- Windows: electron-builder `extraResources` copies `native/audio-service/build/Release/mm-audio-service.exe` to `resources/audio-service/`; located by `serviceBinaryPath(process.resourcesPath)`; signed with the app in the same signing step. If absent, the app runs and video features are unaffected.
- macOS / Linux: CMake build on a runner, Unix socket in `os.tmpdir()`, same layout. **Planned, untested.**
