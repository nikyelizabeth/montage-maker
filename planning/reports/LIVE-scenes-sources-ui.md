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

## Finish (LIVE-scenes-sources-ui-finish) — Agent: Claude, Result: done
- cp1 Live page registered, dark unless `liveStudio`: `NAV_DESTS` `live` (flag `liveStudio`), `workspace.live` command (need `live-studio`), `LIVE_PAGE` + `pageDestinationsFor()` feeding the ONE page pill and Home tab row (no second selector), `View 'live'` rendered in App only when flagged, renderer flag via `store/liveStudioFlag.ts`. Test `pageDestinations.test.ts` (hidden dark, present flagged, command hidden/visible/locked). `npm run ui:inventory` refreshed; command-map doc, shortcut snapshot fixture and uiReachability context updated for the new command.
- cp2 `planning/app/checks/live-mic-row.mjs` (Chromium fake media device): 6/6 PASS (Mic on, meter moves, stop removes meter). Finding: AudioContext could stay suspended; `liveAudioCapture.startMic` now calls `ctx.resume()`. Shot copied to `docs/help/live/images/live-mic-row.png`, referenced in the how-to.
- Tests: `npm test` tests 6664, pass 6653, fail 0 (11 skipped); typecheck clean; `lint:boundaries` ratchet ok; `docs:map` regenerated; build ok (warning: LiveWorkspace now also statically imported by App).

## Board self-check (LiveV6.png vs live-studio-mirage-1366x768.png; mic row live-mic-row-1366x768.png; all themes shot by live-studio-ui.mjs)
| element | board | app | status |
|---|---|---|---|
| Preview/Program monitors, T-bar, transitions | two large monitors, cut/fade/wipe | single layout-box preview (320x180) | MISSING: needs a compositor stream; no fake picture drawn |
| Inputs grid with ON AIR/PREVIEW tiles | 12 thumbnail tiles | source rows with Mute/Gain/Sync/Mic | MISSING: no capture thumbnails yet |
| Audio mixer strips | faders + meters per bus | per-source meter on mic row only | partial: mic meter real, mixer strips later |
| Record / Stream / Virtual camera bar | bottom bar | Record program + shared indicator | Stream / Virtual camera MISSING by rule (no network send) |
| Scenes row | scene chips | scene list + layout picker | present, different placement (flexible per design philosophy) |
| Studio pill / tabs | Live studio pill | Live is a page in the one page pill | by design (owner: one selector) |
UIREVIEW 1200b20 already queued (one round max).
