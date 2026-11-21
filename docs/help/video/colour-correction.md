# Colour correction

Nondestructive colour grade on a video or photo clip: exposure, contrast, highlights, shadows, whites, blacks, temperature, tint, saturation and vibrance, plus **lift / gamma / gain** colour wheels and **RGB / per-channel curves**. Preview and export share one baked 3D LUT.

## Adjust a clip

1. Select a clip on the Video or Music Video timeline.
2. Open **Selection** properties and the **Colour** group.
3. Drag a slider (double-click a slider to reset that control). **Reset all** clears the grade.
4. The compare control shows the current preview mode — **Graded**, **Split**, or **Before**. Click it to cycle graded → split → before → graded (same modes as Ctrl K **Colour grade before/after**).

Ctrl K: **Reset colour grade**, **Colour grade before/after**. Pipeline order tip: the small **i** next to Reset.

## Colour wheels

Under the primary sliders, **Lift**, **Gamma** and **Gain** wheels tint shadows, mids and highlights. Drag inside a wheel for colour; use **Master** under each wheel for a neutral lift/gamma/gain. Double-click a wheel (or its master) to reset that wheel. **Reset wheels** clears all three.

## Curves

**Curves** edits a tone curve for **RGB** or individual **R / G / B** channels. Click the graph to add a point; drag points to reshape. Endpoints stay at black and white (vertical only). **Reset** clears the active channel; **Reset all curves** restores every channel to linear.

**Hue vs saturation** is listed as coming later and is not editable yet.

Bake order inside the grade: primary sliders → wheels → curves (then looks / user LUT as before).

## Match colour

Match the selected clip to a **reference clip** (or match the selection using another panel in the same scene as the reference):

1. Open **Colour** and scroll to **Match colour / shot match**.
2. Choose a reference clip, set **Strength** (0–100%; 0% changes nothing), then **Match to reference**.
3. Or use **Match scene panels** when another panel in the scene should be the reference.
4. For multi-panel compositing, select the look you want to keep and use **Match others to this** — see [Shot matching](shot-matching.md).

Mirage samples Lab colour statistics from the pictures (no network, no model download) and writes **editable** grade controls — exposure, contrast, temperature, tint and saturation — on the same GradeSpec path as the sliders above. Existing wheels and curves stay; you can keep adjusting after the match. One undo step restores the previous grade.

## Order vs HDR and looks

On HDR sources Mirage tone-maps to SDR first, then applies this grade, then creative look filters, then any [user LUT](luts.md). SDR sources skip the tone map. Old projects without a grade open unchanged (identity). Full preview/export/metadata detail: [Colour grade and HDR](colour-and-hdr.md).

## Preview and export

The same GradeSpec bakes a `.cube` used as FFmpeg `lut3d` on export and as the CPU bake in the preview. What you see in the preview is the grade you export.

Picture [scopes](scopes.md) (Waveform Monitor, Vectorscope, Histogram) read that same post-colour Preview frame for judging exposure and colour; they do not change the grade or the export.

To copy colour, curves, wheels, LUT or filters onto other clips (or save a named look), see [Copy and paste look](copy-paste-look.md).

## Screenshots

![Colour grade inspector — Mirage](images/colour-k5-inspector-mirage-1366x768.png)
![Colour grade inspector — Light](images/colour-k5-inspector-light-1366x768.png)
![Colour grade inspector — High contrast](images/colour-k5-inspector-hc-1366x768.png)

![Colour wheels — Mirage](images/colour-c1-curves-wheels-mirage-1366x768.png)
![Colour wheels — Light](images/colour-c1-curves-wheels-light-1366x768.png)
![Colour wheels — High contrast](images/colour-c1-curves-wheels-hc-1366x768.png)

![Colour curves — Mirage](images/colour-c1-curves-detail-mirage-1366x768.png)
![Colour curves — Light](images/colour-c1-curves-detail-light-1366x768.png)
![Colour curves — High contrast](images/colour-c1-curves-detail-hc-1366x768.png)

![Match colour — Mirage](images/colour-c3-match-mirage-1366x768.png)
![Match colour — Light](images/colour-c3-match-light-1366x768.png)
![Match colour — High contrast](images/colour-c3-match-hc-1366x768.png)
