Task: DAW-B7d-ui-transport · Result: partial (part 1 done and committed; the rest of the task is NOT done and needs follow-up tasks, see "Deviations / open questions")

Changes:
- `src/main/audioService.ts`: `clipAck` events are delivered at once in arrival order and are no longer coalesced by name (they are the credit return of a clip stream; coalescing could drop acks and leak credit). Other events are still coalesced.
- `test/fixtures/audio-service-stub.mjs`: new stub mode `clipacks` (50 `clipAck` events). Stub is a protocol stub, not the engine.
- `test/audioService.test.ts`: new test "clipAck events are never coalesced: every credit return arrives, in order".
- `docs/DAW-AUDIO-SERVICE.md`: the B7b note about coalescing now says it is fixed.
- `docs/HANDOFF.md`: "Exact next step" marks the non-coalesced ack as done; points at the 1.6.5 queue.

Commits:
- 5e4713d DAW 1.6.5: DAW-B7d-ui-transport part 1: clipAck delivered without coalescing (credit return), supervisor test, HANDOFF exact next step

Checks:
- `npm run typecheck`: passed (no errors).
- `node --import ./test/ts-hooks.mjs --test test/audioService.test.ts`: 12 pass, 0 fail (native tests skipped: `native/audio-service/build/mm-audio-service.exe` is not built here).
- Full `npm test` and `npm run build` not run: this is not the last commit of the task.

Agent findings: none consulted.

Deviations / open questions:
- The task's scope is not finished. Nothing in main or the renderer yet does any of these (verified by grep: `AudioEngineSession` is not instantiated in `src/main/index.ts`; no transport IPC; no clip loader; `peaksFor` is imported by nothing):
  1. Main-side stream pump: take an audio clip from the music project, resolve the media (unprotected path re-validated in main; protected via `readableFromEncrypted`), `decodeToStereo` chunks, `loadClip` / `sendBinary` / `endClip` under `CreditWindow`, then `setGraph` with `kind: 'audio'` sources. Protected-media path needs the existing library/profile reader wiring; not yet traced.
  2. Import IPC: "Add audio..." and drag from Library/Media/OS, placing a clip at the playhead on an audio track, by reference (no copy). Also the `peaksFor` call for the waveform.
  3. Transport IPC (play/stop/locate/loop, `setTransportReports`) and `transportState` broadcast coalesced to <= 60 Hz for the UI playhead.
  4. Renderer: transport bar and playhead, waveform canvas with virtualisation (SH3), behind `musicStudio`.
  5. Renderer-busy test and the in-app checks (import WAV, waveform, play, meters, loop, locate by ruler). In-app checks need a built native service: `native/audio-service/build/mm-audio-service.exe` is absent in this worktree, so the native test lane cannot run here as it stands. Needs the owner or planner to confirm the build toolchain (CMake + MSVC) is available for unattended runs.
- Suggested split for the planner: B7d-2 pump + IPC (main, unit-testable with the stub and FFmpeg fixture), B7d-3 renderer import/waveform/transport UI (in-app checks), B7d-4 renderer-busy and protected-media checks (native). The original task's "if a step needs native/protocol changes, write a follow-up task" rule applies to the pump only if a supervisor change turns out to be needed.
- Per the task's own rule, I did not start the UI without the pump. Status set to `blocked` in TASK.md so the planner decides the split.

In-app checks: none (the UI part is not built yet).

Manual checks needed: none yet for this part. After the follow-up tasks: real-device playback, meters and audible output (cannot be checked headless).
