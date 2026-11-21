# LIVE-scenes-sources-ui report
Agent: Claude
Result: partial

## What
- cp1: gated Live IPC (scenes load/save, program start/stop) on the shared CaptureController + preload bridge. Dark and non-user-initiated calls refused (live-ipc 5/5).
- cp2: Live workspace UI (scenes, layout picker, source rows, program preview, shared record indicator) behind `liveStudio`; pure helpers `src/shared/live/sceneEdit.ts`; `window.api` isolated in `store/liveService.ts`. Harness `live-studio-ui.mjs` 13/13 (7 themes at 1366x768 + keyboard walk).
- cp3 (part 1): `src/shared/live/audioInput.ts` (LiveAudioInputs: non-blocking feed, meters, protected-content guard), real mic via getUserMedia with per-source meter, help how-to.

Last commit: 3645e63cb.

## Tests (real output, this session)
- `npm run lint:boundaries`: ratchet ok (the earlier autocheck failure was fixed in 90720627e).
- `npm test`: tests 6663, pass 6652, fail 0, cancelled 0, skipped 11.
- `npm run build`: ok (electron-vite; LiveWorkspace chunk emitted).
- Earlier: live-* 23/23, typecheck clean.

## Not done
- Harness shot of the mic row (needs a Chromium fake-media-device flag) and final help screenshots.
- Live is still reachable only via the test gallery; nav page/command registration not wired.
- Real camera/mic evidence (Owner-present: no).
- Board self-check table for the Live screen.

## Follow-ups
Remainder queued as planning/queue/1200a11-LIVE-scenes-sources-ui-finish.md (nav/command wiring, mic-row harness shot, board self-check table). Task closed here.
