# Adjustment layers

An **adjustment layer** grades everything **beneath** it for its time range and box (and optional vector mask), without changing the clips themselves. Preview and export share the same GradeSpec bake used by clip Colour.

![Adjustment layer in the Layers panel](images/lay-adj-1366x768.png)

Layers **above** the adjustment stay ungraded. Overlapping adjustments apply in stack order (each sees the result of the ones below).

## Adjust

1. Open **Layers** and choose **Add adjustment…** (whole frame from the playhead).
2. Select the layer. Use **Exposure**, **Contrast**, **Saturation**, **Temperature** and **Tint** (same colour bake as clip Colour).
3. Optionally set **Opacity**, a **Vector mask**, hide/lock, or reorder with Forward / Backward.

Undo/redo is one step per edit (same as other overlay changes). Save and reopen keeps the settings. Projects that use an adjustment layer stamp `requires: adjustment-layers` so older builds do not overwrite them.

## Notes

- Below-only: background, panels and lower overlays are graded; higher overlays and titles are not.
- Capability: CPU / offline RGBA (canvas preview + FFmpeg `lut3d`). If the preview canvas cannot be read, that frame skips the adjustment; export still applies.
- Full effect-graph ops on adjustment layers (beyond GradeSpec) are not in this cut — reuse clip Colour / looks on clips instead.
- No brand names; no second colour engine.
