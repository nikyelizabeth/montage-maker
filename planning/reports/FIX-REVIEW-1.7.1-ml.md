# FIX-REVIEW-1.7.1-ml

Agent: claude
Result: done

## What / why
REVIEW-1.7.1 HIGH: a scheduled Go Live fired through `LiveScheduleHost.onFire` straight into `liveBroadcastSink.start` with no flag check and no editor showing LIVE + Stop. Now every scheduled fire (stream and record) is gated and the stream start uses the same path as `live:go-live`.

## Changes
- `src/main/liveScheduleHost.ts`: new optional `canFire(entry)` / `onDeferred`. A non-null `canFire` defers the due entry: not marked attempted, status unchanged, fires on a later `tickNow()`. This covers the startup `tickNow()` with no editor (entry stays due).
- `src/main/liveIpc.ts`: `startBroadcast()` extracted from `live:go-live` and shared (health reset, `liveProfile`, adaptive policy). New `live:schedule-ack` channel records the acknowledged editor window and calls `host.tickNow()` so a deferred entry fires when the editor appears. New `schedule.bind` hands `{canFire, start}` to index.ts. `canFire` = flag on and `editorSenderId` equals the acked sender. `start` re-checks both, reads the sealed key, calls `startBroadcast`, and pushes `live:schedule-fire` to the renderer.
- `src/main/index.ts`: host wired with `canFire`/`onDeferred`; stream fire goes through the bound starter (the direct `liveBroadcastSink.start` is gone); `editorSenderId`/`notifyFire`/`bind` supplied.
- `src/preload/index.ts`, `src/renderer/src/store/liveService.ts`, `BroadcastPanel.tsx` (outside the Owns list, required for the ack/LIVE notify; Overlap-ok): the panel acks on mount, shows deferred/refused notices, and on an OK fire reads status (LIVE badge + Stop) and starts the frame pump.
- `test/live-schedule-editor-gate.test.ts` (5 tests).

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/live-schedule.test.ts test/live-schedule-editor-gate.test.ts test/live-broadcast-ipc.test.ts test/live-ipc.test.ts test/live-chat-ipc.test.ts`: tests 24, pass 24, fail 0.
- A first run caught a bug of mine (`canFire() ?? notice` treated the allow value `null` as "not ready"); fixed in index.ts and in the test rig.

## Full suite
`npm test`: tests 6861, pass 6848, fail 1 (`test/windows.test.ts` "every channel the main process sends has a delivery entry": `live:schedule-fire` had none). Fixed by adding `'live:schedule-fire': 'editor'` to DELIVERY in `src/main/windows.ts`; `test/windows.test.ts` rerun: 18 pass, 0 fail. The other 6848 passed in the full run (the full suite was not rerun after the one-line fix).

## Not run
Build, in-app harness (a scheduled-fire UI check with real window), docs/MAP regeneration (new IPC channel `live:schedule-ack`; the runner regenerates MAP after merges).

## Follow-ups / decisions
- Record-kind schedule: gated by the same editor assertion here; the actual recording start path (`startLiveProgram`) is unchanged.
- Deferral is silent for the timer path until an editor acks; the notice is pushed to whichever renderer is listening.
