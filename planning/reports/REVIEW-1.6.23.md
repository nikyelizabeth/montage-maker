# REVIEW-1.6.23 — Capture engine core first slice
Agent: claude
Result: partial (review done, one HIGH fixed; deeper commit-by-commit sweep and two MEDIUM items deferred)

Scope read: `src/main/captureIpc.ts`, `src/main/index.ts` (capture block ~2478), `src/preload/index.ts`, `src/renderer/src/store/captureUiSession.ts`, `src/shared/captureGame.ts`, `src/shared/commands.ts` (capture.stop), `docs/automation/exposed-commands.json`. Not every commit since the previous release was read line by line; coverage is the manager checks plus the privacy/GPL/null-device points in the task.

## Manager checks
| # | Check | Result |
|---|-------|--------|
| 1 | Scheduled capture shows indicator + immediate Stop when it fires | PASS with caveat (M1). Fire opens the screen-picker dialog (user choice; cancel = no capture); renderer then `attachRecorder()` -> `recording:true`; `CaptureRecordIndicator` is mounted in Header + HomeTopBar with `capture.stop` (Mod+Shift+Escape). |
| 2 | Arming needs a user action and can be cancelled with nothing left behind | PASS. `capture:arm` / `arm-cancel` return the view unchanged unless `userInitiated === true`; test "cancel before fire leaves zero fires" green. |
| 3 | Flag off -> every capture:* IPC rejects | PASS. All 16 `CAPTURE_CHANNELS` check `d.enabled()` first; test "flag off: every channel refuses and nothing is written" green. Display-media handler also returns `{}` when flag off. |
| 4 | Exactly one `capture` bridge in `src/preload/index.ts` | **FAIL (HIGH) -> FIXED.** There were two: `api.audio.capture` (with `audioOpen`, unused by the renderer) and top-level `api.capture` (used by the renderer, missing `audioOpen`). Merged into the single top-level `capture` bridge (added `audioOpen`, removed the nested copy). |
| 5 | No capture/record/documents command in `exposed-commands.json` | PASS. Only `labs.recordSafe` matches "record" (DAW record-safe, unrelated). |

## Other acceptance
- Privacy: start is explicit (`userInitiated`), source granted by a one-shot dialog grant; protected capture test: no plaintext on disk, locked profile refuses.
- No libobs/GPL: `captureGame.ts` documents and implements WGC then DXGI duplication only; no injection/hooking/anti-cheat/DRM workaround found.
- Null-device CI paths exist (`capture-record-ipc`, `capture-record-controller`, `capture-schedule` tests). Real-device owner-present checks are not faked.
- Deferred items still dark: capture is behind `devCaptureFlag`; deferral list is `planning/roadmap/DEFERRED-FEATURES.md` (not re-audited row by row).

## Fix made (check 4)
`src/preload/index.ts`: removed nested `audio.capture`, added `audioOpen` to top-level `capture`. Nothing in `src/renderer` referenced `api.audio.capture` (grep), so no caller changed.

## Evidence
- `npm run typecheck`: clean (tsc --noEmit, no output).
- `test/capture-audio-tracks-open.test.ts`: 3 tests, 3 pass, 0 fail.
- `test/capture-record-ipc.test.ts` + `capture-schedule.test.ts` + `capture-record-core.test.ts`: 22 tests, 22 pass, 0 fail.
- Full `npm test` not run (task: typecheck/tests only for tiny fixes).

## Findings deferred (MEDIUM, not blocking)
- M1: if a schedule fires while no editor window has the capture UI mounted (e.g. only the Player window open, or locked), main sets session `recording` but no renderer attaches a recorder or shows the indicator; the window-level `onScheduleFire` listener is only registered from `refreshCaptureUiSession()` in the mounted indicator. Suggested: main-side guard in `onFire` that skips the start unless an editor renderer has acknowledged the schedule-fire listener, or auto-stops when no chunk arrives within N seconds. Suggested FIX id: FIX-REVIEW-1.6.23-ml (manager places).
- M2: no test pins "exactly one `capture` bridge in preload"; add a cheap structural test (count of `capture: {` keys) so a lane-b merge cannot reintroduce the duplicate.

## Manager: delete
none
