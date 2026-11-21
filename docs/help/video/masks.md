# Vector masks and garbage mattes

Shape masks (**rectangle**, **ellipse**, **polygon**, **Bezier**) on a clip, overlay layer or panel, with **feather**, **invert**, **opacity**, and optional **garbage mattes** (subtractive shapes in the same family). Rectangle, ellipse, polygon and Bezier masks are all exported; animated mask values export on clips and panels; on overlay layers they are not played yet (see Notes).

![Vector mask on a clip — Selection properties](images/lay-masks-1366x768.png)

This is **not** the same as **Mask whole-frame overlays over this clip** (panel-exclusion holes cut from whole-frame overlays). That checkbox stays under Masking, sound and crop; vector masks live in their own **Vector mask** group.

## Adjust

1. Select a **clip** (Selection properties › Vector mask), an **overlay** in Layers, or a **panel** in panel properties.
2. Turn on **Vector mask** (starts as a centred rectangle).
3. Choose **Shape**, then adjust box / feather / opacity, or tick **Invert** / **Garbage matte**.
4. Use **+ Rect / Ellipse / Polygon / Bezier** to stack more shapes (primary controls edit the first mask).

Primary mask box, feather and opacity can be animated with the usual keyframe graph (`maskX` / `maskY` / `maskW` / `maskH` / `maskFeather` / `maskOpacity`).

Undo/redo uses the same clip / layer / panel ops. Save and reopen keeps the settings. Projects that use a vector mask stamp `requires: vector-masks` so older builds do not overwrite them.

## Notes

- **What export does:** static **rectangle** and **ellipse** masks are applied in the exported video (FFmpeg `geq` on alpha; soft edges may differ by a few levels, EN-8).
- **Polygon and Bezier masks are exported too.** The export draws the same coverage the preview uses into a small grey picture (shapes only, never your media) and multiplies it into the clip, overlay, adjustment layer or panel. The picture is drawn at up to 1280 px on its longest side and scaled to fit, so very soft edges on a 4K export can differ by a few levels from the preview.
- **Animated mask values on a clip or a panel are exported frame by frame.** The export draws the mask once per output frame (shapes only, never your media; identical frames are drawn once; a panel's mask uses the scene's own time) using the same sampling as the preview.
- **Animated mask values on an overlay layer are not played yet.** Neither the preview nor the export moves a layer's mask over time (both hold the stored values), so they agree, and the export warning says so. Clip and panel masks do not raise it.
- Protected projects: mask intermediates stay in private storage (same rules as other overlays). There is no shared plaintext mask cache.
- Motion tracking and redaction are not in this build.
