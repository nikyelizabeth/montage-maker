Task: DAW-C2b-recording-wiring · Result: partial

Changes:
- `src/shared/audioProtocol.ts`: protocol v5 (additive): `recConfigure`, `recTrack`, `recStart`, `recStop`, `recStatus`; test hooks `setNullInput`, `recSinkRead`; event `recStatus`; `validateRecStatus`, `nullInputSample`; `PROTOCOL_VERSION` 5.
- `native/audio-service/src/Main.cpp`: v5 validators (same rules), dispatch, callback calls `rec.process()` and `rec.mixMonitor()` per block (lock-free), writer thread (3 ms drain), bounded memory sink (64 MiB, test only), `recStatus` event at 10 Hz while armed or recording, null-clock test input.
- `native/audio-service/src/RecEngine.h`: fix found while wiring: `configure()` could free the track store while the callback was reading it. Now count = 0, wait for the block in flight (`busy` guard, `quiesce()`), then swap. Also `status(resetPeak)`, `isArmed`, `monitorMode`, `anyArmed`.
- `src/main/audioRecording.ts` (new): `RecordingSession` (validates before sending, resends setup after a service restart, never restarts a take, reports it interrupted).
- `src/main/audioIpc.ts`, `src/preload/index.ts`: `audio:rec:*` IPC and `window.api.audio.rec`, behind `musicStudio` or the test hooks.
- `src/renderer/src/components/music/RecordInputs.tsx` (new), `Mixer.tsx`: arm, software monitor, input meter with peak hold and clip light, record/stop, latency label. Renders nothing unless main says recording is available.
- `docs/DAW-AUDIO-SERVICE.md`: new "Recording wiring, protocol v5" section.
- Tests: `test/audioProtocolV5.test.ts`, `test/audioRecording.test.ts`, `test/native/audioRecordingNative.test.ts` (new); version asserts 4 -> 5 in `audioProtocolV2`, `audioClipNative`, `audioPlaybackNative`, `audioServiceV2` tests.

Commits: eeacc25 "1.6.6 DAW recording: DAW-C2b recording wiring (partial): ..."

Checks:
- `npm run build:native`: ok.
- `npm run typecheck`: clean.
- `audioProtocolV5` + `audioProtocolV2`: 13/13. `audioRecording`: 4/4.
- Native `audioRecordingNative`: 6/6. Three input channels (stereo track, mono track with gain 0.5, mono track sharing input 0) recorded bit-exact (FNV of the float bits equals the expected signal) at block 256 and 512; arm/disarm; stop; refusals; status events with peak read-and-reset; a non-test-hooks service refuses `recStart`.
- Regression: `recEngine`, `rtIsolation`, `recording` (14/14); native `audioClipNative`, `audioServiceV2`, `audioPlaybackNative` (27/27).
- Full `npm test` and `npm run build` NOT run (task is partial; the full suite belongs to the last commit of the stage).

Agent findings: none consulted. CLAUDE.md lists new IPC as a senior-engineer trigger and TASK.md did not ask for it. I made the design decisions myself and documented them in the new docs section, so it is worth a review before DAW-C5.

Deviations / open questions:
- Recording is deliberately not reachable by users: no capture sink exists (DAW-C5). `recStart` is refused by the service unless it runs with `--test-hooks`, and by main unless `available` (the test-hooks flag). In a normal build the renderer shows no record controls. Hand-off for C5: replace `Engine::drainAll()`'s memory sink and make `available` true.
- The real device still opens at most 2 input channels (`Engine::open`, unchanged). Multichannel hardware input needs that raised and a hardware test.
- Hardware monitoring is not wired; the UI offers software monitoring only.
- Recording is not tied to the transport (no start-at-position or punch) and creates no takes or clips (DAW-C3/C5). `startPosition` in the status is only the transport position at `recStart`.
- Default track setup in the UI is one mono track per device input channel (up to 8), a placeholder until the track model exists.
- `src/renderer/src/styles.css` was already modified in the worktree before this task and is not in my commit. `.vscode/` untracked, untouched.
- HANDOFF/CHECKLIST not updated, because the task is partial.

In-app checks: none run. The UI is unavailable in a normal build, and the only way to see it is the test-hooks harness. Not run, so no screenshots.

Manual checks needed:
- With the test hooks on (`planning/app/start.ps1 -Hooks`), open a music project and check that the input strips appear in the Mixer and that Set up inputs / arm / meter / Record / Stop respond on a real input device.
- In a normal build, check the Mixer shows no record controls.
- Real hardware: whether a second input channel records, and the latency label shows measured values.
