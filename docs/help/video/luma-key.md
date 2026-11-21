# Luma key

Key out **dark or bright** areas of a clip, overlay layer or panel by luminance. Preview and export share one softstep (threshold, softness, invert). There is no separate “preview only” keyer.

![Luma key on a clip — Selection properties](images/lay-luma-key-1366x768.png)

Full **colour** (green/blue screen) keying is not in this build — that comes later.

## Adjust

1. Select a **clip** (Selection properties › Luma key), an **overlay** in Layers, or a **panel** in panel properties.
2. Turn on **Luma key**.
3. Drag **Threshold** (0 = black, 100% = white) and **Softness** (edge width).
4. Optionally tick **Invert (key bright)** to key out highlights instead of shadows.

Undo/redo uses the same clip / layer / panel ops as other properties. Save and reopen keeps the settings. Projects that use a luma key stamp `requires: luma-key` so older builds do not overwrite them.

## Notes

- Classical Rec.709 luminance; no brand names.
- Softness 0 is a hard cut; higher values blend the edge.
- Protected projects: keyed intermediates stay in private storage (same rules as other overlays).
- Transition **Luma wipe** is a different effect (scene joins), not this keyer.
