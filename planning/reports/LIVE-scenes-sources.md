# Report: LIVE-scenes-sources
Agent: Claude
Result: partial (core model + record adapter + tap + flag shipped; UI/IPC/real audio in follow-up `planning/queue/1200a-LIVE-scenes-sources-ui.md`)

## Journey status
No creator journey changed; Live remains dark (no screen exposes it).

## Commits
- 6bf8cb6cc cp1 + cp2a: scene/source/layout model, validation, audio clamps
- this session (cp2b): `src/shared/live/audioTap.ts`, `src/main/liveRecord.ts`, `devLiveStudioFlag`, FLAGS.md row, `docs/help/live/README.md`, `test/live-record.test.ts`

## Why / what
cp2b adds the smallest slice that lets Live reuse Capture without forking it: `startLiveProgram` validates the scene set and starts the shared CaptureController (MMCAP1 writer, encrypt-before-disk, recovery) with a null program source; the lock-free-style drop-on-full `LiveAudioTap` carries mic/system blocks with mute/gain/sync maths; `liveStudio` is registered dark as `MM_FLAG_LIVE_STUDIO`.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/live-record.test.ts`: 5 tests, 5 pass, 0 fail.
- live-scenes.test.ts: 6/6 pass (earlier session).
- `npm run typecheck`: clean.
- `npm test`: tests 6651, pass 6640, fail 0, skipped 11.
- `npm run build`: built OK (electron-vite, main/preload/renderer).
- `npm run docs:map`: regenerated (2835 files).

## Not done (see follow-up)
Gated IPC channels, Live workspace UI and harness shots, indicator wiring while Live records, real mic/system audio into the tap, help how-to with shots. Real camera/mic/screen evidence: untested (not Owner-present).

## Notes
- The flag test only proves the dark cases; the on-case is covered by the existing testHooks pattern.
- Deviation: `Next action` mentioned CaptureController/captureIpc edits; I kept CaptureController unchanged and added a thin adapter instead (no second pipeline, smaller risk).
- Dirty tree on entry (planning shots/checks, untracked test/monitorDeviceSoak.test.ts) not committed.
