Task: DAW-B2-devices-diagnostics · Result: done (with the deviations below)

Changes:
- `src/shared/audioDevices.ts` (new): pure rules: id/choice validation, fallback-to-default (`resolveChoice`), prefs normalisation, state parsing, platform table, planned-features list, diagnostics builder and redaction.
- `src/shared/audioProtocol.ts`: new requests (listBackends, listDevices, openDevice, closeDevice, getDeviceState, testTone, debugUnplug), per-type field allow-list, event `deviceState`.
- `native/audio-service/src/Main.cpp`: WASAPI shared/exclusive open/close, 440 Hz -24 dBFS test tone with fades, input/output peak meters, xrun count, reported latency, rate-change report, disconnect detection (error or 1 s rescan) with auto-reopen on reappearance, `--test-hooks` unplug simulation. ASIO and the other backends are listed as not available with a reason. Pipe loop now polls, so only one thread writes.
- `src/main/audioDevices.ts` (new): Electron-free `DeviceController` (validates, caches lists, resolves saved choice, diagnostics).
- `src/main/audioIpc.ts` (new), `index.ts`, `storage.ts`, `preload/index.ts`: `audio:*` channels (editor only, refused unless `musicStudio` or test hooks), per-profile `audiodevices` app file.
- `src/renderer/src/components/music/AudioDeviceSetup.tsx`, `AudioSetupPage.tsx`, `main.tsx`, `styles.css`: the dialog (SH3 meters, theme tokens) and the test host `MM_TEST_GALLERY=audio`.
- `test/audioDevices.test.ts` (new, 13 tests), `test/fixtures/audio-service-stub.mjs` (labelled fake backend), `test/native/audioServiceNative.test.ts` (real-hardware tests).
- Docs: `DAW-FEATURE-MATRIX.md` rows, `DAW-AUDIO-SERVICE.md`. `planning/app/start.ps1` gets `-Gallery`.

Commits: 3f84ae6 DAW 1.6.5: DAW-B2 device setup and diagnostics

Checks:
- `npm run typecheck`: clean.
- `npm test`: 1878 tests, 1877 pass, 0 fail, 1 skipped (existing skip message). `npm run build`: ok.
- `npm run test:native` (real binary): 5/5 pass.
- Real hardware (default output "Odyssey G95SC (NVIDIA High Definition Audio)", WASAPI shared): opens at 44.1 and 48 kHz with 256 and 512 requested; the driver always uses 480 frames (10 ms), reported output latency 10.0 to 10.9 ms, 0 xruns. Tone: meter events kept flowing and output peak moved to -24 dBFS. Device lists only 48 kHz.

Agent findings: none consulted.

Deviations / open questions:
- `planning/queue/3210-DAW-B0-engine-adr.md` (the rules file) does not exist in the repo; I used the rules summary in TASK.md, the ADR and the matrix.
- No docking registry exists in the code, so the dialog is a self-contained component but is not registered as a detachable panel (Journey 6 prerequisite deferred until the Music Studio shell). It is reachable only via the test host.
- Shared mode ignores the requested buffer size (driver fixed at 480 frames); the UI shows the actual value with a note. Exclusive mode is built but not tested (no hardware test run).
- "Renderer busy for 5 s" is covered only at service level (the tone runs for 3 s by design while no requests are sent; meter events continue); no real busy-renderer test.
- Unplug is simulated (test hook); a real device removal was not tried.
- Diagnostics redaction takes a private-name list but main passes none (profile names are never put in the text by construction).
- Saved prefs use a new app file `audiodevices` rather than the `settings` object, to avoid races with the renderer's whole-settings saves.
- HANDOFF/CHECKLIST not updated (TASK did not say the step completes them).

In-app checks (isolated instance, `start.ps1 -Fresh -Hooks -Gallery audio`):
- Dialog lists devices, opens default WASAPI: pass. `planning/app/shots/165-b2-open-1280.png`
- Change buffer to 256: pass (select changes, actual buffer 480 shown with note).
- Test tone: pass (output meter moved from -28.7 to -24.0 dB, Stop button shown, xruns 0).
- Simulated unplug: pass (Disconnected state, Reconnect button, tone disabled). `planning/app/shots/165-b2-unplug-1280.png`
- Simulated replug: pass (reopened without restart). `planning/app/shots/165-b2-replug-1920.png` (1920x1080 view). Screenshots looked at.

Manual checks needed:
- Listen to the test tone (level and fade) on real speakers/headphones.
- Pull a real USB/Bluetooth output device while the tone plays, then plug it back in.
- Try WASAPI (exclusive) on a device that allows it.
