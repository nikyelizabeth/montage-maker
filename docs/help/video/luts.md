# LUTs (.cube)

Import Iridas/Adobe `.cube` LUTs (1D or 3D, size up to 65), keep them in the Library, and apply them per clip with intensity 0–100%. Built-in neutral samples (Identity, Soft contrast, Cool shadows) are generated in the app — no third-party LUT packs.

## Import and apply

1. Select a clip on the Video or Music Video timeline.
2. Open **Selection** properties → **Colour**.
3. Under **LUT**, choose a built-in or imported LUT, set **Intensity**, and choose **Order vs colour** (Colour then LUT by default, or LUT then colour).
4. **Import .cube…** validates the file, stores it in the Library LUT catalog (encrypted when a protected Library area is unlocked), and applies it to the selection.
5. **Clear LUT** removes the user LUT (the colour grade above is unchanged).

Malformed files are refused with a clear message (size limits, no external INCLUDE files).

Ctrl K: **Import LUT…**, **Clear LUT**.

## Order vs colour correction and looks

Pipeline: HDR tone map (when needed) → colour grade → creative looks → **user LUT** (default). Switch **Order vs colour** to run the user LUT before the colour grade; looks still follow the grade stage.

## Preview and export

Preview samples the same lattice on the CPU. Export uses FFmpeg `lut3d` with tetrahedral interpolation; intensity is baked into the cube so preview and export match. Identity LUTs leave the picture unchanged.

To save the **colour grade** (and optional active user LUT) as a new `.cube` file for use elsewhere, see [Export grade as LUT](lut-export.md).

## Protected Library

When a protected Library folder is unlocked, imported LUTs are stored encrypted with that area’s key. Unlock the area before export or preview can read them. Plain Libraries store LUT objects as ordinary files under the Library `luts` folder.

## Screenshots

![LUT inspector — Mirage](images/colour-k6-lut-mirage-1366x768.png)
![LUT inspector — Light](images/colour-k6-lut-light-1366x768.png)
![LUT inspector — High contrast](images/colour-k6-lut-hc-1366x768.png)
