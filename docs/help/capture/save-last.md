# Save the last N seconds (engine and IPC only, not yet in the app window)

Status: the save-last buffer is implemented in the recording engine and its IPC (`capture:replay-config`, `capture:replay-preview`, `capture:replay-save`) and tested with the dry-run (null) device. **No control for it is shown in the recording panel yet.**

## How it behaves
- Off by default. When you turn it on, it keeps the last N seconds (default 30, allowed 5 to 600) of a recording **you started**. It never buffers outside a recording.
- The buffer is a small rolling set of short segments in the recording's own folder. Old segments are deleted as new ones arrive, so it holds N seconds plus at most one segment (5 seconds).
- A disk limit (default 512 MB) bounds it. If the limit forces it to keep less than N seconds, that is reported (`truncated`) instead of hidden. The newest footage always wins.
- On a protected profile every piece is encrypted before it reaches the disk; a locked profile refuses to buffer. If the buffer fails for any reason, the recording carries on without it and shows a notice.
- The buffer is deleted when you stop. Leftover buffers after a crash are removed by a cleanup that never touches recordings or markers.

## Saving
- **Preview** first: how many seconds and how much data a save would keep.
- **Save** is always your click. It writes a **new** recording through the same writer and journal as a normal one; the running recording is not stopped or changed. You can save repeatedly; each save is its own recording.
- Cancelling or a failed save removes only the partly written new recording.

## Not built yet
- The panel control, the size/time display and the preview dialog.
- Live (streaming) replay adapters, which will read this same buffer rather than keep a second one.
- Real-device checks (not run: owner not present).

Tests: `test/capture-markers-replay.test.ts`.
