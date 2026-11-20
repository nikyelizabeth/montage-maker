# Export grade as LUT

Save the selected clip’s colour grade as an Iridas/Adobe `.cube` file (sizes **17³**, **33³**, or **65³**) with colour-space metadata. Optionally bake the **active user LUT** into the same cube. Local file only — Mirage does not redistribute third-party LUT packs.

## Export

1. Select a video or photo clip and open **Selection** → **Colour**.
2. Adjust the grade (and optionally apply a [user LUT](luts.md)).
3. Under **Export grade as LUT**, choose **Size** and whether to **Include user LUT**.
4. Choose **Export .cube…** and pick a save location.

Ctrl K: **Export grade as LUT…**.

## Composition order

The exported cube bakes:

- **Colour grade** (always), authored in display-referred Rec.709/sRGB (`display-srgb`).
- **Active user LUT** when Include is Yes (same intensity and order as the clip: Colour then LUT, or LUT then colour).

**Creative looks** are not included. Pipeline reminder for the picture itself: HDR tone map (when needed) → colour grade → looks → user LUT. The export cube is for the grade (+ optional user LUT) only.

Metadata comments in the file: `COLOUR_SPACE`, `PRIMARIES rec709`, `TRANSFER sdr`, `COMPOSITION`, plus `DOMAIN_MIN` / `DOMAIN_MAX` 0…1. This is not a cinema J2K/DCI XYZ cube.

## Re-import

Import the saved `.cube` with [LUTs](luts.md) (**Import .cube…**) to apply approximately the same look on another clip. Lattice size and interpolation mean a re-import is close, not a bit-exact clone of every grade slider.

## Protected projects

Export writes an ordinary `.cube` you choose on disk. It does not write into a protected Library folder. Unlock protected Library areas first if you need the active encrypted user LUT included in the bake.

## Screenshots

![Export grade as LUT — Mirage](images/colour-sf12-export-mirage-1366x768.png)
![Export grade as LUT — Light](images/colour-sf12-export-light-1366x768.png)
![Export grade as LUT — High contrast](images/colour-sf12-export-hc-1366x768.png)
