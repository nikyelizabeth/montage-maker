# Copy and paste look

Copy a clip’s **look** — colour correction, curves, colour wheels, LUT, and filters/effects — and paste chosen parts onto other clips. You can also save a named **look preset** with this profile.

## Paste Attributes checklist

1. Select the clip that has the look you want.
2. Choose **Edit › Copy Attributes** (or the timeline clip menu).
3. Select the clips to change, or plan to paste onto the scene / whole montage in the dialog.
4. Choose **Edit › Paste Attributes…** (`Ctrl+Alt+V`).
5. In **Paste onto**, pick **Selected clips**, **This scene**, or **Whole montage**.
6. Tick only the parts to copy (for example **Colour correction** and **LUT**, leave **Curves** unticked).
7. Press **Paste**. One undo step restores every target at once.

Only parts the source clip actually has are listed. Clips that cannot take a chosen part are skipped and left unchanged.

Filters and effects use the existing **Filters and effects** attribute group — there is no second clipboard.

## Look presets

In **Selection › Colour**, under **Look presets**:

1. Tick the parts to include.
2. Type a name and press **Save look**.
3. Later, press **Apply** on a saved look (uses the inspector **Apply to** scope).

Presets store grade parameters, Library LUT ids and effect settings only. They never copy media files or LUT cube bytes. When the profile is protected, presets are kept with that profile’s encrypted settings.

## Related

- [Colour correction](colour-correction.md) — grade, wheels and curves
- [LUTs](luts.md) — Library and built-in `.cube` LUTs

## Screenshots

![Paste Attributes look checklist — Mirage](images/colour-c4-look-mirage-1366x768.png)
![Paste Attributes look checklist — Light](images/colour-c4-look-light-1366x768.png)
![Paste Attributes look checklist — High contrast](images/colour-c4-look-hc-1366x768.png)
