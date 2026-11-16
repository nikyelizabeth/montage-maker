# Multiband compressor

The **Multiband compressor** splits the sound into 3, 4 or 5 frequency bands and compresses each band on its own. Use it to hold down a boomy low end without touching the vocal, to smooth harsh highs, or to glue a mix bus.

Add it from **Add insert** in **Effects on <track>** (pick **Multiband compressor**, or one of its presets: **Mix bus glue (3 bands)**, **Vocal smoother (4 bands)**, **Master 5 bands (look-ahead)**). On the mixer strip it shows as **Multi**.

![Effects on Bass in the Light theme: the Multiband compressor editor with the band drawing (frequency marks at 100 Hz, 1 kHz and 10 kHz, crossovers labelled 150 Hz and 1.5 kHz, the low band at 4:1, the other two off) and the GR meter beside it; below, Bands 3 / 4 / 5, Look-ahead, Output and Dry/wet, the Crossovers row (Bands 1–2 at 150 Hz, Bands 2–3 at 1.5 kHz) and the Band 1 row (Threshold -40 dB, Ratio 4:1, Attack, Release, Gain)](images/strip-multiband.png)

The controls are grouped in rows: **Bands**, **Look-ahead**, **Output** and **Dry/wet** first, then the **Crossovers** row, then one row per band (**Band 1**, **Band 2**, …) with its Threshold, Ratio, Attack, Release and Gain.

| Control | What it does |
|---|---|
| **Bands** (3, 4, 5) | How many bands. Only the crossovers and band rows in use are shown. |
| **Crossovers**: **Bands 1–2** … **Bands 4–5** (20 Hz–20 kHz) | Where one band ends and the next begins, low to high. Crossovers always stay in order: one set below the previous one is moved just above it. |
| **Threshold** (-60–0 dB) | Level in that band above which it is turned down. |
| **Ratio** (1–20 :1) | How hard it is turned down. **1:1** means the band is not compressed (shown as **off** in the drawing). |
| **Attack / Release** (0.1–200 ms / 5–2000 ms) | How fast the band reacts and lets go. Low bands usually want slower settings than high ones. |
| **Gain** (-24–24 dB) | Level of that band after compression (make-up, or a broad EQ move). |
| **Look-ahead** (Off, 1, 2, 5, 10 ms) | The compressor hears the sound that much earlier, so fast peaks are already caught when they arrive. It delays the track by that time; the mixer compensates automatically (plugin delay compensation), so the track stays in time with the others. |
| **Output** (-24–24 dB) | Level of the whole result. |

The drawing above the knobs shows the bands from 20 Hz to 20 kHz (marks at 100 Hz, 1 kHz and 10 kHz), each crossover's frequency at its line, each band's gain as a level line and its ratio. The **GR** meter beside it shows the most any band is turning down right now; it reads **–** while the audio engine sends no reading. With look-ahead on, its time is shown under the meter.

- With every band at **1:1** and **0 dB** gain the bands add up to the original level at every frequency (within 0.05 dB): splitting alone does not colour the sound.
- Every pick or knob gesture is **one Undo step**. Crossovers, thresholds, ratios, attack, release, gain and output can be automated; Bands and Look-ahead cannot (they restart the effect or change its delay).
- Playback and export sound the same at any buffer size.
- A project with a multiband compressor needs this version. An older version opens it with the effect shown as "Unavailable effect (made with a newer version)" and keeps your settings; the project file is backed up automatically before the first save that adds one.

## Measured accuracy

Checked on every build (native test "multiband compressor"): bands at 1:1 sum flat (0.0000 dB measured, 0.05 dB allowed) with 3, 4 and 5 bands; with only the low band at 4:1 and -40 dB, a 60 Hz tone at -6 dBFS drops by 21.3 dB while a 5 kHz tone in the same signal stays within 0.0001 dB; band gains of +6 and -6 dB land within 0.03 dB; 5 ms look-ahead lowers the first peak of a loud onset from -4.7 to -11.9 dBFS and is reported as 240 frames of delay at 48 kHz. The same 60 Hz drop (-21.27 dB) is measured in a real exported mix.

## Limits

- Minimum-phase crossovers only (no linear-phase mode).
- One gain-reduction meter for the whole effect (the band with the most reduction), not one per band.
- No sidechain key and no mid/side mode on the multiband compressor.
- Music Studio is behind the development `musicStudio` flag.
