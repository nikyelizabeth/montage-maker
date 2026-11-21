# Quick trim a capture

Trim a finished screen recording to a shorter clip **without** opening the timeline editor. The original recording stays as it is; trim always creates a **new** Library capture.

Status: the trim model, encrypted apply path and checks are in the engine (`captureTrim` / `captureTrimApply`). **No trim control is shown in the recording panel yet.**

## How it behaves
- Choose an in and out time (seconds of recorded time). The window is limited to the length of the capture; keeping less than one second is refused with a notice.
- **Preview** shows the clamped window before anything is written.
- **Apply** copies the overlapping encoder segments into a **new** capture. The source folder is never rewritten.
- **Undo** discards only that new capture. The source is untouched.
- On a protected profile the new capture uses the same encrypted writer as recording. A locked profile refuses rather than writing plaintext.
- A small `trim.json` sidecar records the in/out recipe (sealed when the profile is protected).

## Not built yet
- The panel control and preview dialog in the app window.
- Frame-accurate cut (path-B segments are selected by time proportion, not a frame index).
- Real-device trim walkthrough (owner not present).

See also [Platform parity](parity.md) and [Recording](recording-core.md).

Tests: `test/capture-trim.test.ts`.
