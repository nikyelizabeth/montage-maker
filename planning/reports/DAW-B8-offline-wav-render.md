Task: DAW-B8-offline-wav-render · Result: partial (WAV render works end to end; three items below are not done)

## Changes
- `native/audio-service/src/OfflineRender.h` (new): deterministic offline renderer on a PRIVATE `mmrt::Engine` + `Controller` over the shared `ClipStore` (same mixing code as the device callback, no device, no clock; playback is never disturbed). Quantising: 32-bit float unchanged; 16/24-bit `floor(x*2^(n-1)+0.5)` clamped; optional TPDF (xorshift32, fixed seed). Float-bit FNV hash + peak for tests.
- `native/audio-service/src/Main.cpp`: protocol v4. `renderOffline` now starts a session over the last graph (kept from setGraph/setTrack/setMaster); new `renderPull` (≤4096 frames, base64 PCM in the JSON reply), `renderCancel`, test-hook `captureStart`/`captureRead` (records the real-time callback's float output on the manual null clock). `events` form answers "not supported yet".
- `src/shared/audioProtocol.ts`: v4 types, validators, `requiredVersion`, `MAX_RENDER_PULL_FRAMES`.
- `src/shared/audioRender.ts` (new): request validation, render span (whole arrangement + tail / loop / selection), WAV header (PCM 16/24, float 32 with `fact`, channel count from the render, no metadata chunks), output file check.
- `src/main/audioRender.ts` (new): `AudioRenderJobs` (queue of one, progress, cancel, retry, remove/archive; `ExternalJobs` shape so it lists in Jobs and never waits for video exports), `plainSink` (`<file>.part` in the target folder, fsync, rename), `encryptedSink` (MMENC2).
- `src/main/chunked.ts`: `ChunkedWriter` (streaming MMENC2, last chunk flagged on finish, no plaintext on disk).
- `src/main/audioPlaybackIpc.ts`, `src/preload/index.ts`: `audio:render:start` (save dialog; `MM_TEST_SAVE_WAV` answers it only with the test hooks), registered with `registerExternalJobs`; `cancelRenders()` at quit (`src/main/index.ts`).
- `src/shared/commands.ts`, `menuModel.ts`, `renderer/store/menuItems.ts`, `App.tsx`, `components/music/RenderMixDialog.tsx`: `music.exportWav` "Mix as WAV…" under File > Export, hidden while the flag is off; dialog (range, tail, 16/24/32-float, dither at 16-bit).
- `src/shared/jobs.ts`: summary type `'audio-render'`.
- Tests: `test/native/audioRenderNative.test.ts` (10), `test/audioRender.test.ts` (4); updated protocol-version expectations in `audioProtocolV2`, `audioClipNative`, `audioPlaybackNative`, `audioServiceV2` (also "not supported yet"), `studioNav`.
- Docs: `DAW-AUDIO-SERVICE.md`, `DAW-FEATURE-MATRIX.md` (WAV row), `spec/2026-11-03-ui-command-map.md`.
- `planning/app/checks/b8-run.mjs` (in-app check, not committed).

## Commits
- c2844ce DAW 1.6.5: DAW-B8 offline WAV render: pull-based deterministic renderOffline (private engine, protocol v4), WAV writer in main (.part + rename, MMENC2 sink), Jobs-list render job, File > Export > Mix as WAV, native tests

## Checks
- `npm run typecheck`: clean. `npm run build`: ok (native rebuilt with `npm run build:native`).
- `npm test`: 1987 tests, 1986 pass, 0 fail, 1 skipped.
- Native (7 files, 49 tests): all pass, including the 10 new render tests: click track at 120 bpm (exact positions), two overlapping clips with fades (16/24/32f exact sample values), tempo-change fixture (clicks exactly on `TempoMap` samples, length = model), byte-identical twice + golden SHA-256 pinned, TPDF seeded (≤1 LSB), **real-time capture == offline `floatHash` and peak (0 LSB, no tolerance)**, cancel (prompt, partial and final both absent), service killed mid-render (job failed with message, folder empty, service restarts, a later render works), media-gap refusal + retry, protected sink (encrypted, decrypts to the plain WAV, folder scanned every 2 ms: no plaintext name ever existed), duplicate target refused / session gone after cancel.

## Agent findings
none consulted.

## Deviations / open questions
1. **Protected destination is not wired to the Library.** The encrypted sink exists and is tested, but the IPC only offers the normal save dialog. Putting an encrypted result into the Library index needs a decision (the existing `deliver()` expects a finished plaintext file in staging, which the task forbids). Needs your call on the approach.
2. **No automated test with a concurrent video export job** (`addRenderJob` needs ffmpeg/electron). By construction render jobs use `registerExternalJobs` and never touch the export queue (`pump`), so neither waits for the other; please verify once by hand.
3. **Time-selection range** is supported in the request/service/tests, but the Music Studio has no time-selection UI yet, so the dialog offers whole arrangement (+tail) and loop only.
4. Pull model instead of the single streaming `renderOffline`: I added v4 requests `renderPull`/`renderCancel` (+ test hooks) so the single-threaded service never blocks on a slow reader and cancel is just the next request. `events[]` is validated but not rendered ("not supported yet"); graph form only.
5. The render mixes the service's current graph, so `PlaybackSession.sync` (loads clips, sets graph) runs at the start of each attempt; the live playback graph is therefore set to the snapshot being rendered.
6. App lock stops the audio service (existing behaviour), which fails a render in flight with "audio engine stopped… try again" (retry works). Workspace switches and locking other windows do not touch it. Quit cancels renders and deletes the partial.
7. Golden hash depends on the C runtime's `sin`/`cos` (pan law); it is pinned for this build/CPU class.
8. HANDOFF/CHECKLIST not updated (TASK said update matrix rows only).

## In-app checks
- `planning/app/checks/b8-run.mjs` (dev override, isolated data): File > Export > Mix as WAV… found in the menu, dialog opens (shot `planning/app/shots/165-b8-dialog.png`), render job appears in the Jobs list as `audio-render` and finishes `done` ("24-bit WAV"), file is 864,044 bytes = expected for 3 s 24-bit stereo 48 kHz, header RIFF/2 ch/48000/24-bit, no `.part` left (shot `planning/app/shots/165-b8-done.png`): PASS.
- Cancel in the app: not run (the 3 s fixture finishes too fast); cancel is covered by the native test.

## Manual checks needed
- Jobs panel: progress text while a long render runs, and "Open in Player" / play on the finished WAV (the summary lists the file in `outputs`; I did not verify the Jobs panel's buttons for this job type).
- Start a video export and a Mix as WAV together; both finish.
- Listen to a 16-bit render with dither on a quiet passage.
