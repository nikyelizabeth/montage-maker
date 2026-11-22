# LIVE-virtual-cam
Agent: Claude
Result: done (null-device path; real OS adapters honestly deferred)

## What / why
Added `src/shared/live/virtualCamera.ts`: sink interface (`VirtualCameraSink`), honest per-platform capability matrix, `NullVirtualCameraSink` for CI, and a controller. The controller never auto-starts. It routes every frame through `authorizeLiveOutput` (privacy curtain), so with the curtain up only the safe slate reaches the sink. Stop, lock and device loss close the sink and clear the queue. Permission denial on open is reported as an error state with no output.

## Codex decision
No licence-clean user-mode OS adapter exists to bundle without a signed driver/extension, paid SDK or purchase. Windows, macOS and Linux therefore report `unavailable` with a reason (`needsOwnerDecision: true`). The path is listed in `planning/replan/proposed-tasks/1.7.0-next/90-DEFERRED.md`. No driver, GPL or third-party vcam product added; `docs/DEPENDENCIES.md` records that no dependency was added.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/live-virtual-cam.test.ts`: tests 7, pass 7, fail 0.
- `npm run typecheck`: clean.
- `npm test`: tests 6752, pass 6740, fail 0, cancelled 0.
- `npm run build`: built OK.
- `npm run docs:map` and `help:offline:gen` regenerated.

## Not done
- Receiving-app geometry/colour/fps measurement: not done (no adapter exists; OWNER-PRESENT not applicable).
- Help screenshot: not taken (no UI change; the Live workspace has no vcam control yet). Wiring the controller into LiveWorkspace Start/Stop/lock plus an indicator is a follow-up (UI task needing the board/UIREVIEW process).
- Untracked `test/monitorDeviceSoak.test.ts` is not from this task and was left alone.
