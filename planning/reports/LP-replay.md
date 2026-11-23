# LP-replay report
Agent: claude
Result: done

## What
Live instant replay as a thin adapter on the one encrypted CaptureRing (dark behind `liveStudio`, same gate as the rest of LiveWorkspace). No second ring, no new IPC, nothing in exposed-commands.json.

## Reuse map (checkpoint 1)
| Need | Reused | Where |
|---|---|---|
| Buffer, trim, encryption, decoy isolation | `CaptureRing` (only `new CaptureRing` is in `CaptureController.makeRing`) | src/main/captureRing.ts |
| Config / preview / save | `capture:replay-config`, `capture:replay-preview`, `capture:replay-save` (save needs userInitiated=true, never stops the recording) | src/main/captureIpc.ts |
| Limits (5-600 s, 512 MB, segment 5 s) | `shared/captureReplay` clamps and `replayOff` | src/shared/captureReplay.ts |
| Live program record | `CaptureController` via live IPC, so the ring fills during a Live recording | LiveWorkspace `recording` |

## Added
- `src/shared/live/replay.ts`: pure parse/gating/state helpers (status parse + clamp, block reasons, save result keeps the id only, Stop clears preview, budget line).
- `src/renderer/src/components/live/ReplayPanel.tsx`: `ReplayPanel` (presentational) + `ReplaySection` (talks to `window.api.capture.replay*`) + `saveLiveReplayFromPad`.
- `LiveWorkspace.tsx`: renders `ReplaySection`; the soundboard `replay` pad now calls the same save command (was a no-op), skipped while the privacy curtain is on.
- `test/live-replay.test.tsx`: 8 tests.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/live-replay.test.tsx`: tests 8, pass 8, fail 0.
- Capture + UI-gate set (`capture-markers-replay`, `capture-markers-ui`, `ui/qaUi`, `shortcutSnapshot`, `automation*`, `uiSecurity*`): tests 124, pass 124, fail 0. The existing ring tests cover wraparound within one segment, save-last output, and protected/locked ring with no plaintext; I did not duplicate them.
- Full `npm test` / `npm run build`: not run (task is a small adapter; not the last commit of a stage).

## Acceptance
- Preview/save last N via CaptureRing APIs, limits from CAP: yes.
- Protected segments stay encrypted / no shared cache: unchanged, the ring is untouched; Live holds counters only. A test asserts no Live file imports CaptureRing.
- Live Stop clears the preview: `clearReplayOnStop` when `recording` turns false (tested).
- Harness paused: no app screenshots.

## Notes / deferred
- Buffer fills only while a Live recording runs (the ring is made with the recording writer); the panel says so ("Press Record...").
- No hotkey binding added (would be a new command); the pad hook is the only extra entry point.
- Unrelated dirty files in the tree (baselines, styles.css, nodeEdit.ts, other reports) were not committed.
