# Blend modes

How an **overlay** or **background layer** mixes with the picture under it. Preview (canvas) and export (FFmpeg) share one registry: the same mode name and opacity drive both paths. There is no separate “preview only” blend engine.

## Modes

| Mode | What it does |
|---|---|
| **Normal** | Covers what is under it (standard composite). Default when unset. |
| **Screen** | Lightens; good for glows and light overlays. |
| **Multiply** | Darkens; good for shadows and darkening washes. |
| **Add** | Adds light (clips at white); strong glows. |
| **Overlay** | Contrast mix of multiply and screen. |
| **Darken** | Keeps the darker of the two pictures per channel. |
| **Lighten** | Keeps the lighter of the two pictures per channel. |
| **Soft light** | Gentle contrast (softer than Overlay). |
| **Hard light** | Stronger contrast (harder than Overlay). |
| **Difference** | Absolute difference of the channels. |
| **Exclusion** | Softer difference-style mix. |
| **Colour dodge** | Brightens by the overlay (FFmpeg `dodge`). |
| **Colour burn** | Darkens by the overlay (FFmpeg `burn`). |

Unset or unknown blend values load as **Normal**. Older projects without these mode names are unchanged.

## Where to set them

- **Layers** panel and overlay / background Inspector selects (existing controls — not a second picker)
- Background layer blend on the timeline context menu
- Undo/redo uses the same layer / background ops as before

## Notes

- Opacity still multiplies with the blend (8-bit alpha shared by preview and export).
- Soft light / hard light use the browser canvas and FFmpeg classical names; tiny formula differences may exist within the usual preview–export tolerance.
- Protected projects: any baked overlay cache stays in private storage (unchanged).
