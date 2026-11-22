# Retouch: clone, heal, dodge, burn, blur, sharpen, smudge (in development)

Image Studio is off unless it is enabled for this build. With it on, the **Retouch** tab paints small fixes directly on the picture. Nothing here changes the original file: every stroke is saved as a small setting next to the picture, and **Export as new file** applies the strokes to a new file.

![Burn and blur strokes on the Retouch tab](images/image-retouch-mirage.png)

## Paint a fix
1. Open the **Retouch** tab and choose a **Retouch tool**.
2. Set **Size**, **Hardness** and **Strength**, then drag on the picture. Each drag is one stroke and appears in the list below the controls.
3. **Undo last stroke** removes the newest stroke. Untick a stroke to hide it without losing it, or **Remove** it. **Reset edits** clears every edit, retouch strokes included. Up to 32 strokes per picture.

| Tool | What it does |
| --- | --- |
| **Clone** | Copies pixels from a source point. Click the picture to set the source (Alt-click picks a new one), then paint over the area to cover. |
| **Heal** | Like Clone, but the copied pixels are matched to the tone around the spot so the patch does not show. |
| **Spot heal** | Click or paint a small spot (dust, a blemish). The source is found next to the spot for you. |
| **Dodge (lighten)** / **Burn (darken)** | Lightens or darkens where you paint. **Tones** limits it to shadows, midtones or highlights. |
| **Blur** / **Sharpen** | Softens or crisps only where you paint. |
| **Smudge** | Drags the colours along the stroke, like a finger in wet paint. |

## Good to know
- Strokes are applied in the order of the list, after the colour adjustments and local adjustments and before the effects on the Filter tab.
- Brush size and positions are relative to the picture, so the preview matches the exported file to within a mean difference of 4 levels (out of 255). Spot heal chooses its source from the picture's pixels, so on a very detailed picture the preview and a full-size export can pick a different neighbouring patch.
- Large pictures are processed in small pieces so the app stays responsive; a very large picture with strokes can need more memory and may be refused with a message instead of freezing.
- Not in this build: liquify, face-aware retouch, generative removal and warps. Pictures in a protected area are not exported to a plain file here.
