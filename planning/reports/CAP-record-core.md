# CAP-record-core
Agent: claude
Result: partial

## What
Capture engine core, Electron-free and dark (no UI exposure): session state machine (`src/shared/capture.ts`), path-B encrypted segment writer plus recovery scan (`src/main/captureStore.ts`), controller glue (`src/main/captureController.ts`), help page `docs/help/capture/recording-core.md` (states plainly that nothing is in the app yet).

## Tests (real output this session)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/capture-record-core.test.ts test/capture-record-controller.test.ts`: tests 11, pass 11, fail 0.
- Full `npm test` and `npm run build`: NOT run (task not finished; final-stage check).
- Real-device evidence deferred (owner not present).

## Not done
Real source (Chromium display-media grant in main), IPC, Library destination, indicator + Stop UI, harness shots, final full test/build. These need a UI pass and cannot be validated without a device. Follow-up: CAP-record-ui (queue file requested below).

## Manager: follow-up
Manager stop/queue rules: the runner places the follow-up; proposed id CAP-record-ui, Depends CAP-record-core, same Owns.
