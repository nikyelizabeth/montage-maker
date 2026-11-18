# Detect tempo and Key & chords

Find the tempo, beats, key and chords of an audio sample in your Library. Each result shows a confidence, and you can correct anything the detector got wrong. Analysis only runs when you ask for it. It runs on your computer, in the background, and never on the audio playback thread.

## Use it

1. In Music Studio, open a MIDI clip in the **MIDI Editor**. Then open **More ▾ → Sampler → Sample library**.
2. Pick a sample (click its name). Under **Find loop**, press **Analyse**. You can also search **Detect tempo and Key & chords** in Ctrl K while a sample is picked.
3. The panel shows:
   - **Detect tempo**: the tempo in bpm and a confidence chip.
   - **Key**: the key, with its own confidence chip.
   - **Key & chords**: the first 16 chord segments in order. **N** means "no chord" (silence, or no clear match).
4. The sample's row also shows the result (for example "120 BPM Key: C major").

![Detected tempo, key and chords for a sample](images/detect-tempo-key-chords.png)

### Confidence

Each value has a confidence from 0 to 100 %. Below 50 % the chip reads **uncertain** and is shown muted, so check that value by ear. Chord buttons with low confidence are shown plain. Hover over a chord to see its time span and confidence.

### Correct a result

- **Tempo**: **Halve** or **Double** fixes the common half-speed or double-speed reading. You can also type a tempo (20 to 400 bpm) and press **Set tempo**. The beat grid is rebuilt from the new tempo.
- **Key**: choose another key, or **No key**.
- **Chord**: click a chord segment, then choose the right chord (or **No chord (N)**). Chords you set are marked with `*`.
- Corrected values show a **corrected** chip. Changing one part keeps your other corrections.
- **Reset to detected** removes all your corrections for this sample. The detection itself is never changed, so you can always reset.

![Tempo halved: the chip reads corrected](images/detect-tempo-key-chords-corrected.png)

Results and corrections are kept per audio content. Picking the same sample later shows them again without a new analysis, and **Analyse** then shows the stored result.

## Protected items

For a sample in a protected Library folder:
- The detection and your corrections are encrypted with that folder's key and saved in its private cache. They are never saved in plain text, never in the shared cache, and never in the profile's settings files.
- While the folder is locked, nothing is shown or saved. After you unlock it, your corrections come back, also after a restart.

Other samples' results are saved in your profile, encrypted when profile encryption is on.

## Shortcuts

No default key. Use Ctrl K → **Detect tempo and Key & chords** while a sample is picked in the Sample library.

## Limits

- One constant tempo per file, between 60 and 200 bpm as detected (a correction can go from 20 to 400). Tempi above about 170 bpm can read at half speed, and below about 70 at double speed: use Halve or Double.
- One key per file. Chords come in five types only: major, minor, 7, maj7 and m7. No sus, dim or aug.
- Files longer than 10 minutes are refused with a message. They are never half-analysed.
- The detector was tested on synthetic click and chord material. Real mixes with weak drums, swing or tempo drift will score lower, so check uncertain values.
- Analysis does not change the sample, the project or the sampler zone.
