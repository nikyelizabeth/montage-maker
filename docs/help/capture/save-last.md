# Save the last N seconds

Status: Save last sits in the recording panel when capture is switched on (development builds with the capture flag). Real-device checks have not been run (owner not present).

## Where it is (when switched on)
**Edit → Preferences…** (or **Settings**), then **Cameras & capture**, in the screen-recording block, above **Record screen…**.

## Turn it on
1. Tick **Save last**.
2. Choose how many seconds to keep: **15 s**, **30 s**, **60 s** or **120 s** (default 30).
3. The budget line next to the controls shows **Save last: off** when unchecked, or while buffering something like `Buffer 0s of 30s · 0 MB of 512.0 MB`. If the disk limit forces a shorter buffer, the line ends with **(disk limit)**.

## How it behaves
- Off by default. When you turn it on, it keeps the last N seconds of a recording **you started**. It never buffers outside a recording.
- The buffer is a small rolling set of short segments in the recording's own folder. Old segments are deleted as new ones arrive.
- A disk limit (default 512 MB) bounds it. If the limit forces it to keep less than N seconds, that is reported on the budget line instead of hidden. The newest footage always wins.
- On a protected profile every piece is encrypted before it reaches the disk; a locked profile refuses to buffer. If the buffer fails for any reason, the recording carries on without it and shows a notice.
- The buffer is deleted when you stop. Leftover buffers after a crash are removed by a cleanup that never touches recordings or markers.

## Preview then Save
1. While recording with Save last on, press **Preview last…**.
2. The **Save last seconds** dialog shows how many seconds, chunks and data a save would keep, and that the current recording keeps going.
3. Press **Save** to write a **new** recording through the same writer and journal as a normal one; the running recording is not stopped or changed. You can save repeatedly; each save is its own recording. **Cancel** closes the dialog with no new file.
4. Cancelling or a failed save removes only the partly written new recording.

## Not done yet
- Live (streaming) replay adapters, which will read this same buffer rather than keep a second one.
- Real-device checks (not run: owner not present).

## Screenshots
![Save last idle controls](images/cap-markers-idle-mirage-1366x768.png)

![Preview last dialog](images/cap-markers-preview-mirage-1366x768.png)

Tests: `test/capture-markers-replay.test.ts`, `test/capture-markers-ui.test.ts`.
