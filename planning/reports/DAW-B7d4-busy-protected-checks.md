Task: DAW-B7d4-busy-protected-checks · Result: partial (the two named test groups are done and pass; the B7 items that need the UI, real-device listening or other parts are listed below and NOT done)

Changes:
- `test/native/audioBusyProtectedNative.test.ts` (new, 2 tests, real native service, headless): (1) renderer busy: paced null device, clip streamed through the pump, this process blocked 3 s; position advanced >= 2.8 s, still playing, callbackOverruns 0, lateCommands 0, missingFrames 0. (2) protected media end to end: encrypted item -> pump -> real service, bit-exact, private TEMP stays empty, no plaintext signature or audio-looking file, no key/domain/path/name in any control-channel traffic, spawn args or env.
- `package.json`: `test:native` includes the new file.

Commits:
- ad5966b DAW 1.6.5: DAW-B7d4-busy-protected-checks: native tests for renderer-busy playback and protected-media playback (no plaintext on disk, no key/path to the service)

Checks:
- `npm run build:native` OK; `npm run test:native` 39 pass / 0 fail / 0 skipped; `npm run typecheck` clean; `npm test` 1983 tests, 1982 pass, 0 fail, 1 skipped (pre-existing); `npm run build` OK.

Agent findings: none consulted.

Deviations / open questions:
- Possible engine issue, not investigated: a clip at timeline start 0 through pump + `renderBlocks` gave a checksum different from the source PCM (plain WAV and protected, 5000 and 60000 frames); at start 1000 it is bit-exact. Suggest a follow-up to find the first differing frame.
- Service stdio is ignored, so "no key in logs" is checked on control traffic, args and env only.
- The busy test blocks the test process, not an Electron renderer; "FFmpeg import during playback" variant not done.
- Not done from original B7: in-app checks/screenshots, `docs/THIRD-PARTY-AUDIO.md` note, matrix rows, workspace-switch check.

In-app checks: none.

Manual checks needed: real-device audible playback, meters, glitch-free under real renderer load (all headless runs used the null device); in-app import/waveform/play/loop/locate flow.
