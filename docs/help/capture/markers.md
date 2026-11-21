# Capture markers (engine and IPC only, not yet in the app window)

Status: markers are implemented in the recording engine and its IPC (`capture:marker`) and tested with the dry-run (null) device. **No marker button or hotkey is shown in the recording panel yet**, so nothing on this page can be done from the user interface today.

## What a marker is
- The same marker as on the project timeline: a time, a name, a colour. Capture adds no second marker type.
- The time is **recorded time**: seconds of footage that were actually written. A pause does not advance it, so a marker lines up with the saved recording.
- A marker added with no name is called "Marker 2", "Marker 3" and so on. A name that is empty after cleaning gets the same default; colours outside the palette are replaced by a palette colour.
- A recording holds up to 500 markers. When full, the marker is refused with a notice and nothing is lost.
- Markers can only be added while recording (not while paused or stopped).

## Saved with the recording
Each marker is written to the recording's folder the moment it is added, so a crash keeps the markers made so far. On a protected profile the marker file is encrypted (names are your content); a locked profile refuses to save a marker instead of writing it in plain text.

## Not built yet
- The marker button and hotkey in the recording panel, and showing markers in the Library list.
- Real-device checks (not run: owner not present).

Tests: `test/capture-markers-replay.test.ts`.
