# Multicam editing (Video)

Cut between several camera angles on one multicam group in the Video timeline. Each cut is one undo step. Preview and export expand the same switch plan into ordinary clips, so the picture and the chosen audio mode match.

This page is the **general** multicam switch bar. It is **not** Music Video **Takes** (song sync + Build angles) — that assist stays separate: [Multicam takes](../music-video/music-video-assists.md#multicam-takes).

![Multicam switch bar with angle buttons and Reference audio](images/mc-switch-bar-1366x768.png)

## When the bar appears
The multicam bar shows above the timeline tools when the open arrangement has a multicam group and you are working with a clip that plays that group (`multicamRef`). Projects without a group look unchanged.

**Honest limit:** this build ships switch / audio-mode / preview-export for a group that already exists. There is **no** finished “New multicam group / Sync angles” UI in Video yet (sync helpers exist in code; the create-and-sync job is a follow-up). Do not expect a Takes-style toolbar here. Until that UI ships, only projects that already contain a multicam group (for example from a harness or a later ingest path) show the bar.

## Use it
1. Select the multicam host clip (or leave the project’s only group selected).
2. Move the playhead where the cut should land (whole frames).
3. Click an **angle** button on the bar, or use Ctrl K **Multicam: cut to angle 1…9** / **next** / **previous**. One undo step; **Ctrl+Z** restores the previous angle lane.
4. Toggle **Reference audio** ↔ **Audio follows video**:
   - **Reference audio** — picture changes; sound stays on the reference angle through the cuts.
   - **Audio follows video** — sound follows the angle shown at each cut.
5. Save and reopen: switches and the audio mode stay with the project.

![After cutting to angle 2 (Close)](images/mc-switch-angle2-1366x768.png)

## Limits
- Not picture-lock, not CC-8 playhead frame extract, and not a fixed angle-count product (the list scrolls; keys **1–9** map the first nine angles).
- Offline or missing angles leave a gap — another angle is never substituted silently.
- Music Video **Takes** (beat snap, Sync, Build angles) is a different feature; do not treat this page as that workflow.
- Creating and waveform-syncing a new group from the Library is not documented as done here.

## Interface levels
Available in Video (and anywhere the shared multicam bar is mounted) when a multicam group is present. Quick / Standard / Pro do not hide the cuts.

## Evidence
Units under `test/multicam-*.test.ts` (model, switch, expand, parity). Harness `planning/app/checks/mc-switch-ui.mjs` (bar, cut to angle 2, undo/redo, reopen, audio mode). Help images: `mc-switch-bar-1366x768.png`, `mc-switch-angle2-1366x768.png`, `mc-switch-audio-1366x768.png`.
