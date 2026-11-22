# Retime a clip and lead with sound

This tutorial is the journey stage after a rough cut: give one shot a speed curve, try reverse or boomerang, freeze a frame, and drag a J/L sound edge. It does not cover optical flow, multicam, or a full export polish. Use your own footage — no Open-demo project ships these steps yet (the existing demo is music-only).

## Steps

1. Open a Video or Music Video project with at least two clips on the timeline. Switch to Advanced so the Clip Inspector Speed group is available.
2. Select one video clip. Open **Speed** → **Speed curve (ramp)**. Choose **Slow-mo dip**, read the consequence line, then **Apply speed curve**. Undo with **Ctrl+Z** if you want the old length back. See [Speed curves](../video/speed-ramps.md).
3. Select another clip (or clear the ramp). Tick **Reverse**, or set a **Boomerang leg** and tick **Boomerang (forward and back)**. Play: the picture moves as set and the clip is silent. Untick to restore. See [Freeze, reverse and boomerang](../video/freeze-reverse-boomerang.md).
4. Put the playhead on a clip, set **Freeze for** (for example 2 s), press **Freeze frame at playhead**. Confirm the still, then undo if you do not want it.
5. Select a clip that has sound. Press **Shift+J** for a one-second J cut, or drag the thin sound strip along the bottom of the clip: pull the left or right end to grow or shrink the offset. The picture length stays the same; the whole drag is one undo. See [J and L cuts](../video/jl-cuts.md).
6. Save, reopen, and check that the ramp / reverse or boomerang / freeze / J/L offset are still there.

## Shortcuts used

| Step | Keys / control |
|---|---|
| Command Search | **Ctrl+K** (unchanged; ramps are Inspector-only) |
| J cut / L cut | **Shift+J** / **Shift+L** |
| Undo | **Ctrl+Z** |
| Shortcut map editor | [Keyboard shortcuts](../settings/keyboard-shortcuts.md) — link only; do not change the map for this tutorial |

## Limits

- Sound is off while a clip is ramped, reversed, frozen or in boomerang.
- Edge drag stops at what the source file has left; no snapping yet.
- High-fps every-frame slow motion below 0.25× uses [slow-motion conform](../video/slow-motion-conform.md), not a ramp.
- No demo montage file is bundled for these steps; start from your own project (same honesty as the rough-cut tutorial).
