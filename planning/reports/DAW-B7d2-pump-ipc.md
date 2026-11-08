Task: DAW-B7d2-pump-ipc · Result: done (main side only, as scoped; the renderer UI is not part of this task)

Changes:
- `src/shared/audioPlayback.ts` (new, pure): `sectionToGraph` (music section -> engine graph with audio sources; clips whose media is not loaded are left out, so they play silence), `validateTransportRequest` / `validateImportRequest` (untrusted input), `placeSequential` + `lengthInSamples` (import placement at the playhead), `RateGate` (leading + trailing limiter, <= 60 Hz, newest value never lost).
- `src/main/audioPump.ts` (new, Electron-free): `ClipPump` (loadClip, chunks from `decodeToStereo` under `CreditWindow` with `clipAck` credit return, endClip with the real length, unloadClip on any failure, abort, re-stream of known clips after a service restart) and `PlaybackSession` (handle table per media key, load what the section uses, unload what it no longer uses, setGraph before and after loading, syncs serialised).
- `src/main/audioPlaybackIpc.ts` (new): lazy session (created on first call, only when `musicStudio` or test hooks are on, so video-only never starts the service); channels `audio:playback:sync`, `audio:playback:import`, `audio:playback:peaks` (uses `peaksFor`), `audio:transport`, `audio:transportReports`; broadcast `audio:transportState` through `RateGate`. References are re-validated in main (`checkMediaRef`: absolute local file, audio/video extension, regular file; `mmlib:` refs go through the Library's access). Protected media: `resolveProtected` + `openEncrypted` + `readableFromEncrypted` into FFmpeg's stdin, in memory only.
- `src/main/audioIpc.ts`: `musicAudioService()` extracted so both IPC modules share the one service (device controller unchanged).
- `src/main/index.ts`: registers the new IPC; `resetPlayback()` on lock and quit.
- `src/preload/index.ts`: `audio.playback.{sync, importRefs, peaks, transport, setReports, onTransportState}`.
- `test/audioPump.test.ts` (new, 12 tests), `test/native/audioPlaybackNative.test.ts` (new, 3 tests), `package.json` (`test:native` includes the new file).

Commits:
- b333149 DAW 1.6.5: DAW-B7d2-pump-ipc: stream pump (loadClip/chunks/endClip under CreditWindow, restart replay), playback session, import/peaks/transport IPC, transportState broadcast <= 60 Hz, unit and native tests

Checks:
- `npm run build:native`: built (CMake + MSVC ran unattended).
- `npm run typecheck`: passed.
- `npm run test:native` (before adding the new file): 34 pass, 0 fail, 0 skipped (real binary ran, real device opened). New file alone: 3 pass, 0 fail.
- `npm test` (full): 1977 tests, 1976 pass, 0 fail, 1 skipped.
- `npm run build`: passed.
- Unit tests with a fake service + real FFmpeg on generated WAVs: exact decoded samples in order; credit window holds exactly 15 chunks in flight without acks and finishes after acks; refused chunk and bad file fail the load and unload; restart replays; session loads once, unloads unused, reports missing/failed; transport/import validators; placement; RateGate <= 60/s.
- Native: a 700k-frame WAV through the real pump and real `clipAck` credit return plays back bit-exact through `renderBlocks` (checksum equal to the WAV samples); removing a clip gives silence; `transportState` reports validate and the gated output is <= 61 in any second.

Agent findings: none consulted.

Deviations / open questions:
- Protected media duration/channel probe uses the existing `probeMedia`, which (per `protectedPaths.localFile`) may make a temporary decrypted copy unless strict mode forbids it (then import of protected items is refused with the strict-mode message). Only the decode is in-memory; a stdin-based probe would be a follow-up if the owner wants zero staging for protected audio.
- `audio:playback:import` returns descriptors (ref, name, length, start, channels); registering the media entry in the project and issuing `addClip` is the renderer part (B7d-3). Protected items return the generic name "Protected audio".
- No automated test covers the Electron-bound handlers (`audioPlaybackIpc.ts`) or the "video-only never starts the service" guarantee beyond the `musicAudioService()` flag check; both need the in-app run (B7d-3/4).
- Protected-path end-to-end (real Library, locked folder) and the renderer-busy test are not done here (remaining parts per the previous report: B7d-3 renderer UI, B7d-4 busy/protected in-app checks).
- HANDOFF/CHECKLIST not updated: the task did not say the step completes.

In-app checks: none (no UI in this task).

Manual checks needed: none yet. After the renderer part: real-device playback, meters, audible output.
