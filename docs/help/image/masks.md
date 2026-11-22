# Local adjustments and masks (in development)

Image Studio is off unless it is enabled for this build. With it on, the **Local** tab beside **Crop**, **Adjust** and **Filter** changes only part of a picture. Nothing here changes the original file: the masks are saved as small settings next to the picture and **Export as new file** applies them to a new file.

![A radial local adjustment on the Local tab](images/image-masks-radial-mirage.png)

## Make a local adjustment
1. Open the **Local** tab.
2. Choose a shape: **Rectangle**, **Ellipse**, **Linear** (a gradient, strongest at its start) or **Radial** (strongest in the middle).
3. Set **Exposure**, **Contrast**, **Saturation** or **Vibrance**. They use the same colour maths as the **Adjust** tab, but only where the mask covers the picture.
4. Use **Feather** for a soft edge, **Strength** to fade the effect, **Invert selection** to change the rest of the picture instead. Rectangle and Ellipse also have Left, Top, Width and Height.

## Paint or draw a selection
- **Brush** and **Eraser**: drag over the picture. The brush adds to the selected adjustment (or starts a new one); the eraser removes paint. The brush has presets (**Soft**, **Hard**, **Airbrush**, **Detail**) and these settings:
  - **Brush size** and **Hardness** set the tip.
  - **Opacity** caps how strong one stroke can get; **Flow** makes a stroke build up gradually as you drag over the same spot.
  - **Spacing** sets the distance between dabs; **Smoothing** steadies a shaky line (the line follows your pointer a little behind).
  - **Pen pressure** (on by default): with a pen or touch screen that reports pressure, pressing harder makes the stroke wider. A mouse has no pressure and always paints at full width, so the setting changes nothing for it. Tilt is not used.
  Each stroke is saved with the settings it was painted with, so changing the brush later never changes earlier strokes. Custom brush tips are not in this build.
- **Lasso**: drag around an area and release; the outline closes into a shape. Choose **Add**, **Subtract** or **Intersect** to say how it combines with the shapes already in the adjustment.

![A brush stroke added to a radial adjustment](images/image-masks-brush-mirage.png)

## Good to know
- Select an adjustment in the list to edit it, or **Remove this adjustment**. **Reset edits** clears all edits, masks included. Up to 8 adjustments per picture.
- Masks are placed on the picture as shown after turn and crop, so change the crop first.
- Big pictures are processed in small steps so the app stays responsive. Pictures over the Image Studio size limit are refused, as before.
- **Not in this build:** automatic subject or sky masks, masks on video, and masks in protected areas written to a plain file (a protected picture is still not exported to a plain file here).
