# Recording core (engine only, not yet in the app)

Status: the recording engine exists and is tested with a dry-run (null) device. **No recording control is shown in the app yet.** Nothing on this page can be done from the user interface today.

## What the engine guarantees
- Recording starts only from an explicit user action on a source the system has allowed. It never starts by itself.
- If the system takes back permission or the source disappears, the recording pauses with a plain notice. It does not keep recording a different area.
- Stop is available the whole time a recording is live.
- Recording is written in short encrypted segments. A write error (for example a locked profile or a full disk) pauses the recording and keeps every segment already saved.
- After a crash, a scan finds the recoverable segments. The recovery scan reports damage and never deletes anything.

## Not built yet
- Choosing a window or region. The screen picker, indicator with Stop, Library list and recovery notice are described in `recording-ui.md` (dark behind a dev flag).
- Real-device checks (not run: owner not present).

Tests: `test/capture-record-core.test.ts`, `test/capture-record-controller.test.ts`.
