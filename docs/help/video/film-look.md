# Film look

A small set of creative **look** filters for a film-style picture: **Grain**, **Soft glow**, and the existing **Vignette**. Preview and export share one recipe (same maths / FFmpeg graph). There are no brand or film-stock names.

## Filters

| Look | What it does |
|---|---|
| **Grain** | Fine deterministic grain (spatial pattern). Strength 0–100%. |
| **Soft glow** | Soft bloom around detail (negative unsharp). Strength 0–100%. Heavier than a simple colour look. |
| **Vignette** | Darkens the corners (unchanged existing look — reuse it; do not stack a second vignette op). |

**Gate weave** (subtle temporal weave) is not in this first slice.

## Suggested stack

Apply in order (Effects / filter steps or the palette):

1. Grain (~45%)
2. Soft glow (~55%)
3. Vignette (~50%)

You can use any one alone, or mix with other looks (Warm, Sepia, …) and with the colour grade. Order on the clip: lens → colour grade → looks → user LUT.

## Where to find them

- Effects palette and filter step list (Grain, Soft glow sit with the other looks)
- Drag a look onto a clip, or set steps under Effects
- Copy/paste attributes still uses the shared **effects** group (no parallel clipboard)

## Screenshots

![Film look stack on a clip — Mirage](images/fx-film-look-mirage-1366x768.png)
