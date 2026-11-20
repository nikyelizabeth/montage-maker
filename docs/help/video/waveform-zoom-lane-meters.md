# Waveform zoom and lane meters

On the Video timeline, soundtrack waveforms can be enlarged **vertically** so quiet detail is easier to see. That zoom is **display only**: it never changes clip gain, mix levels or the export. Per-lane meters in the track header show peak and RMS at the playhead from the same waveform peaks the timeline already draws.

## Waveform zoom

1. Open a project in **Advanced** so the timeline is visible.
2. Use the waveform height controls next to the timeline zoom buttons (**Waveform zoom in / out / reset**), or hold **Alt** and scroll the mouse wheel over the timeline.
3. Or run **Waveform zoom in**, **Waveform zoom out** or **Waveform zoom reset** from Ctrl K / Command Search, or **Edit › Timeline**.

The height is remembered with the other timeline view settings for that project (not inside the project file, and not in undo). Reset returns to natural height (1×).

## Lane meters

Each video panel header and the Music (video sound) header shows a thin meter:

- **RMS** fills the lower portion of the bar.
- **Peak** fills above that.
- A **hold** line marks the recent peak (falls back over about 1.5 s unless reduced motion is on, in which case the hold tracks the level immediately).

Levels come from the preview waveform peaks (100 samples a second) for the clip under the playhead on that lane. A muted or hidden lane reads as silence. **Video-only projects never start the Music Studio audio service** for these meters.

Protected media stays on the existing encrypted peak path (`.peaks.mmenc`); nothing plaintext is written for protected items.

## Screenshots

Waveform height controls (W− / W1 / W+) and lane meters on the Video timeline. The meters sit in each panel header and the Music header; levels come from preview waveform peaks at the playhead.

![Waveform zoom and lane meters — Mirage](images/ce-waveform-meters-mirage-1366x768.png)

![Waveform height after W+ (Mirage)](images/ce-waveform-meters-zoomed-1366x768.png)

![Waveform zoom and lane meters — Light](images/ce-waveform-meters-light-1366x768.png)

![Waveform zoom and lane meters — High contrast](images/ce-waveform-meters-hc-1366x768.png)

![Waveform zoom and lane meters — 150% UI scale](images/ce-waveform-meters-150-1366x768.png)

## Limits

- Vertical zoom applies to soundtrack waveforms drawn on the Video timeline music lane. It does not change Music Studio arrangement waveforms or mixer meters.
- Lane meters are a guide for editing, not a mastering loudness meter (use the mixer / mastering scopes for that).
- Peaks are shared with Library and Split view; a missing waveform shows an empty meter until peaks load.
