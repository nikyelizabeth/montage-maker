# Report: CAP-record-core

Agent: claude
Result: partial

## What / why
CAP-contract is done (report `planning/reports/CAP-contract.md`, Result: done), so checkpoints 1-2 ran. This slice adds the pure capture session model and the path-B writer/recovery. It is not wired to any OS source or UI yet, so nothing user-visible ships and no help page was added (unfinished controls stay dark).

## Journey status
No creator journey changed. J2/J3/J7 recording stages stay planned.

## Changes (touched modules: new files only)
- `src/shared/capture.ts`: `CaptureSource`, `reduceCapture` state machine, `indicatorFor`.
  - Start needs `userInitiated` and a `granted` source.
  - A revoked or disconnected source pauses with a notice.
  - Resume refuses a different or ungranted source.
  - Stop is always allowed while live.
  - Pause is refused when the source cannot pause.
  - Regions are validated against their parent.
- `src/main/captureStore.ts`: `CaptureStore` / `CaptureWriter`, MMCAP1 segments.
  - Same CRC + fsync + AES-GCM-before-disk contract as `recordingStore.ts` (reuses `crc32`, `Protection`).
  - A locked profile refuses to record.
  - Recovery scan reports a torn tail and never deletes or rewrites.
  - Segments roll on pause/resume.
- `test/capture-record-core.test.ts` (null-device dry-run, no real capture).
- `docs/MAP.md` regenerated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/capture-record-core.test.ts`: tests 6, pass 6, fail 0.
- `npm run typecheck`: exit 0.
- `npm run docs:map:check`: was stale, ran `npm run docs:map` (2758 files).
- Full `npm test` and `npm run build`: NOT run this session (reserved for the last commit of the task).

## Session 2 (Agent: claude)
- Added `src/main/captureController.ts`: Electron-free glue of session machine + writer. Start needs `userInitiated` and a granted source; chunks are serialised and ignored while paused; a write failure (profile locked mid-recording) pauses with a notice and keeps earlier chunks; revoke/disconnect pauses; stop always finishes the journal; nothing deleted.
- `test/capture-record-controller.test.ts`: 5 tests, null device only. Real output with the core tests: tests 11, pass 11, fail 0. `npm run typecheck`: exit 0. MAP regenerated (2760 files).
- Real-device evidence deferred (owner not present); no real capture started.

## Not done (remaining for this task)
- Real source registration (Chromium display-media grant brokered in main; `browser.ts` deny stays as is).
- Encoder-chunk feed into `CaptureWriter`, with destination to the encrypted Library / jobs.
- Capture-scoped indicator UI + Stop control, IPC, commands registry entry.
- `docs/help/capture/*`, COVERAGE and harness screenshots once the UI exists.
- Final full test + build.
- Owner-present real-device evidence: untested, no hardware claims.

## Decisions
- The writer takes opaque encoder chunks, so it does not depend on which encoder (MediaRecorder or WebCodecs) is chosen. No libobs, no I06 implied.

Follow-up: task stays `Status: ready` (see STATE).
