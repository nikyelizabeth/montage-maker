# FIX-REVIEW-1.6.23-capture-guard
Agent: Claude
Result: done

## What / why
REVIEW-1.6.23 M1 (privacy): a scheduled capture could enter the recording state with no editor showing the indicator. M2: pin one preload `capture` bridge.

## Changes (modules: main capture IPC, preload bridge, renderer capture session)
- `src/main/captureIpc.ts`: scheduled `onFire` now refuses unless the live editor window (dep `editorSenderId`, wired in `src/main/index.ts` capture block to the editor `win.webContents.id`) has acknowledged via new `capture:schedule-ack`. Otherwise no start, notice "Scheduled capture skipped: open the editor to record." (Player-only, closed or destroyed editor, ack from another window all fail closed.) After a successful scheduled start a first-chunk watchdog (15 s, injectable) stops the controller and notifies "Scheduled recording stopped: no recording data arrived."; any chunk or stop clears it. New channels `capture:schedule-ack` / `capture:schedule-unack` refuse when the flag is off.
- `src/preload/index.ts`: `capture.scheduleAck/scheduleUnack` on the single bridge.
- `src/renderer/src/store/captureUiSession.ts`: acks only after the schedule-fire listener is attached (the header indicator calls `refreshCaptureUiSession` on mount); unacks on reset.
- Locked profile: store write failure keeps state idle with the notice relayed and no watchdog (tested).
- Tests: new `test/capture-schedule-guard.test.ts` (7 tests: no editor, unacked editor, wrong-window ack + unack, locked store, auto-stop with no chunk, chunk disarms watchdog, one preload capture bridge).

## Tests
- `capture-schedule-guard`, `capture-schedule`, `capture-record-ipc`: 23 tests, pass 23, fail 0.
- `npm run typecheck`: clean.
- Full `npm test`: tests 6640, pass 6629, fail 0.
- No in-app harness run (logic is main-process; indicator UI unchanged). Capture stays dark behind devCaptureFlag; null device only.

## Deferred risk
- Ack is cleared on explicit reset/unack only; an editor reload re-acks on next indicator mount, but between reload start and re-mount the old ack still matches the same webContents id. The 15 s no-chunk watchdog bounds that window.
