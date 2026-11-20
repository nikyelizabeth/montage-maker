# Video scopes (Waveform Monitor)

Picture scopes sit beside the Preview so you can judge exposure and colour after the grade. They read the **post-colour** Preview frame (grade, looks and user LUT already applied). They never change the project or the export.

## Open scopes

1. Open a Video or Music Video project with a picture on the timeline.
2. On the Preview tool row, click the **Scopes** button (or leave them open from a previous session in this profile).
3. Choose **Waveform**, **Vectorscope** or **Histogram**.

Esc closes the floating panel. The panel stays inside the window’s work area so it is not hidden behind the taskbar.

## Waveform Monitor

**Luma** shows brightness down the vertical axis against horizontal position. **RGB parade** shows red, green and blue side by side. Use them to spot crushed blacks, clipped highlights and channel imbalance.

## Vectorscope

Plots Rec.709 chroma (Cb / Cr). A warm **skin-tone line** (~123°) helps keep faces on a natural axis. Grey sits at the centre; saturated colours sit farther out.

## Histogram

Shows how many pixels fall at each level for luma (white) and R / G / B. A grade that lifts exposure moves the peak to the right.

## Pause on play

**Pause on play** (on by default) freezes the last scope frame while the Preview plays, so scopes do not compete with playback for CPU. Turn it off to keep scopes live during play (throttled). Preference is remembered per profile.

## Screenshots

Waveform (RGB parade):

![Waveform scopes — Mirage](images/colour-c2-scopes-mirage-1366x768.png)
![Waveform scopes — Light](images/colour-c2-scopes-light-1366x768.png)
![Waveform scopes — High contrast](images/colour-c2-scopes-hc-1366x768.png)

Vectorscope (skin-tone line):

![Vectorscope — Mirage](images/colour-c2-vectorscope-mirage-1366x768.png)
![Vectorscope — Light](images/colour-c2-vectorscope-light-1366x768.png)
![Vectorscope — High contrast](images/colour-c2-vectorscope-hc-1366x768.png)

Histogram (luma + RGB):

![Histogram — Mirage](images/colour-c2-histogram-mirage-1366x768.png)
![Histogram — Light](images/colour-c2-histogram-light-1366x768.png)
![Histogram — High contrast](images/colour-c2-histogram-hc-1366x768.png)

## Related

- [Colour correction](colour-correction.md) — wheels, curves and primary grade
- [Colour grade and HDR](colour-and-hdr.md) — preview / export bake order
