# Lens correction

Optical correction for barrel / fisheye distortion, chromatic aberration (CA) and vignette on a video or photo clip. This is **not** the creative Look filters named Vignette or Chromatic aberration — those stay under Effects as looks.

Builtin profiles are **Montage Mirage synthetic** calibrations (phone-wide, phone ultrawide, action-cam). They are not OEM factory packs. You can also import a **user-made** JSON profile. Lensfun is **not** linked in this release (see [attribution](lens-profiles-ATTRIBUTION.md)).

## Adjust a clip

1. Select a clip on the Video or Music Video timeline.
2. Open **Selection** properties and the **Lens** group.
3. Pick a **Profile**, or leave Manual and drag k1 / k2 / CA / vignette / centre.
4. **Strength** scales the correction. **Reset** clears it (Ctrl K › **Reset lens correction**).
5. **Import JSON…** loads a user-authored Mirage lens profile (coeffs + optional licence/provenance).

## Preview and export

The same coefficients drive the preview CPU warp and the export FFmpeg chain (`lenscorrection`, optional `rgbashift` for CA, `vignette=mode=backward`). Order: **lens → colour grade → looks → user LUT**.

## Screenshots

![Lens correction inspector — Mirage](images/colour-lens-inspector-mirage-1366x768.png)
![Lens correction inspector — Light](images/colour-lens-inspector-light-1366x768.png)
![Lens correction inspector — High contrast](images/colour-lens-inspector-hc-1366x768.png)
