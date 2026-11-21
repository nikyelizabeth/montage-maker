# Capture markers

Status: markers work in the recording panel when capture is switched on (development builds with the capture flag). Real-device checks have not been run (owner not present).

## Where it is (when switched on)
**Edit → Preferences…** (or **Settings**), then **Cameras & capture**, in the screen-recording block. Markers appear only while a recording is running.

## Add a marker
1. Press **Record screen…** and choose a screen (see [Record your screen](recording-ui.md)).
2. While the **Recording your screen** line is visible, press **Marker** or the **M** key.
3. The panel shows a short notice (for example “Added Marker 2”). **M** is ignored when you are typing in a text field. Markers are disabled while the recording is paused.

## What a marker is
- The same marker as on the project timeline: a time, a name, a colour. Capture adds no second marker type.
- The time is **recorded time**: seconds of footage that were actually written. A pause does not advance it, so a marker lines up with the saved recording.
- A marker added with no name is called "Marker 2", "Marker 3" and so on. A name that is empty after cleaning gets the same default; colours outside the palette are replaced by a palette colour.
- A recording holds up to 500 markers. When full, the marker is refused with a notice and nothing is lost.

## Saved with the recording
Each marker is written to the recording's folder the moment it is added, so a crash keeps the markers made so far. On a protected profile the marker file is encrypted (names are your content); a locked profile refuses to save a marker instead of writing it in plain text.

## Not done yet
- Showing markers in the Library list of finished recordings.
- Real-device checks (not run: owner not present).

## Screenshot
![Marker and Preview last while recording](images/cap-markers-recording-mirage-1366x768.png)

Tests: `test/capture-markers-replay.test.ts`, `test/capture-markers-ui.test.ts`.
