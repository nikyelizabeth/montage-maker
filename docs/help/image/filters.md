# Image effects: blur, sharpen, noise, distort, render (in development)

Image Studio is off unless it is enabled for this build. With it on, the **Filter** tab has an **Effects** list under the colour filter. Nothing here changes the original file: the effects are saved as small settings next to the picture, and **Export as new file** applies them to a new file.

![Gaussian blur and Swirl in the effects list](images/image-filters-mirage.png)

## Add an effect
1. Open the **Filter** tab.
2. Choose an **Effect type**, then an **Effect**, then **Add effect**. It is added to the end of the list and the preview updates.
3. Move the sliders. The list is applied from top to bottom, so **Move up** and **Move down** change the result. Untick an effect to turn it off without losing its settings, or **Remove** it. **Reset edits** clears everything, effects included. Up to 16 effects per picture.

| Type | Effects |
| --- | --- |
| Blur | **Gaussian blur** (radius), **Motion blur** (length and angle) |
| Sharpen | **Unsharp mask** (amount and radius) |
| Noise | **Add noise** (amount and seed), **Reduce noise** (strength) |
| Distort | **Pinch / bulge** (negative pinches in, positive bulges out), **Swirl**, **Ripple** (amount and wave size) |
| Render | **Vignette** (amount and size), **Border** (width and shade from black to white) |

## Good to know
- Sizes are relative to the shorter side of the picture, so the preview matches the exported file: for the blur, sharpen, distort and render effects the two agree to within a mean difference of 4 levels (out of 255).
- **Add noise** is the exception: it is random grain, so it is finer on a bigger picture. The same seed on the same picture size always gives the same grain.
- Large pictures are processed in small pieces so the app stays responsive; a very large picture with effects can need more memory and may be refused with a message instead of freezing. Effects are 8-bit; 16- and 32-bit (HDR) effects are not in this build.
- Pictures in a protected area are not exported to a plain file here.
