# Detect tempo and Key & chords

Find the tempo, beats, bars, key and chords of an audio sample in your Library. Each result shows a confidence, and you can correct anything the detector got wrong. Analysis runs on your computer, in the background, and never on the audio playback thread. It starts when you press **Analyse**, and also by itself, one file at a time, for audio you import into the Library (press **Analyse** if an import has not been analysed yet).

## Use it

1. In Music Studio, open a MIDI clip in the **MIDI Editor**. Then open **More ▾ → Sampler → Sample library**.
2. Pick a sample (click its name). Under **Find loop**, press **Analyse**. You can also search **Detect tempo and Key & chords** in Ctrl K while a sample is picked.
3. The panel shows:
   - **Detect tempo**: the tempo in BPM and a confidence chip.
   - **Key & chords**: the key (with its own confidence chip), then the first 16 chord segments in order. **No chord** means silence or no clear match.
4. The sample's row also shows the result (for example "120 BPM Key: C major").

![Detected tempo, key and chords for a sample](images/detect-tempo-key-chords.png)

### Confidence

Each value has a confidence from 0 to 100 %. Below 50 % the chip reads **uncertain** and is shown muted, so check that value by ear. Chord buttons with low confidence end in **?**. Hover over a chord to see its time span and confidence.

### Correct a result

- **Tempo**: **Halve** or **Double** fixes the common half-speed or double-speed reading. You can also type a tempo (20 to 400 BPM) and press **Set tempo**. The beat grid is rebuilt from the new tempo. After you add, move or delete beats by hand, your beats set the tempo: the tempo chip reads **from beats**, and **Halve**, **Double**, the **Tempo (BPM)** field and **Set tempo** are off. The **ⓘ** next to them says why (click or focus it; screen readers read the reason with each control). Undo the beat edits or **Reset to detected** to change the tempo again.
- **Key**: choose another key, or **No key**.
- **Chord**: click a chord segment, then choose the right chord (or **No chord**). Chords you set are marked with `*`.
- Corrected values show a **corrected** chip. Changing one part keeps your other corrections.
- **Reset to detected** removes all your corrections for this sample. The detection itself is never changed, so you can always reset.

![Tempo halved: the chip reads corrected](images/detect-tempo-key-chords-corrected.png)

Results and corrections are kept per audio content. Picking the same sample later shows them again without a new analysis, and **Analyse** stays disabled while a result is shown (**Reset to detected** undoes your changes). A sample analysed by an older version (before bars and onsets were detected) keeps **Analyse** available: press it to find its bars and onsets; your corrections are kept.

## Beats, bars and onsets

Under the tempo, a strip shows the whole sample: short dotted ticks at the bottom are **onsets** (where a sound starts), thin lines are **beats**, and taller lines in the accent colour are the **first beat of each bar**. The selected beat is drawn thicker.

- **Select a beat**: click it. Click it again to deselect. Any change to the beat list (add, delete, Halve, Double, undo, reset) clears the selection.
- **Add a beat**: click an empty spot on the strip.
- **Move a beat**: drag it sideways. It stays between its neighbours and stays selected.
- **Delete a beat**: select it, then **Delete beat** (or press Delete while it has focus).
- **Make bar start**: select a beat, then **Make bar start** (or press Enter). Bars are counted from that beat, both ways.
- **Zoom**: **Fit**, **2x**, **4x** or **8x**. On long files the strip is always wide enough to keep beats apart and scrolls sideways inside itself.
- **Beats per bar**: choose 2 to 8. The detector assumes 4 until you change it.
- **Snap**: choose what a click or drag snaps to: **Off**, **Onset**, **Beat**, **Half bar** or **Bar**. A click only snaps when a target is close.
- **Undo beat edit**: undoes your last edit on this strip, one step at a time (also in Ctrl K). Ctrl+Z (project undo) does not undo strip edits.
- **Reset to detected** removes your beat and bar edits along with the other corrections.

![The beat strip under the tempo, with one beat selected](images/detect-tempo-key-chords-beats.png)

Detected bar starts are a guess: the detector groups the beats by the bar length and picks the group with the strongest accents. When that is unclear, check the first bar by ear and use **Make bar start**.

Your beat edits are kept per audio content, like the other corrections, and are encrypted for samples in a protected folder.

## Protected items

For a sample in a protected Library folder:
- A result found when you import the file stays in memory only. It is saved (encrypted) the first time you correct something.
- The detection and your corrections are encrypted with that folder's key and saved in its private cache. They are never saved in plain text, never in the shared cache, and never in the profile's settings files.
- While the folder is locked, nothing is shown or saved. After you unlock it, your corrections come back, also after a restart.

Other samples' results are saved in your profile, encrypted when profile encryption is on.

## Shortcuts

No default key. Use Ctrl K → **Detect tempo and Key & chords** while a sample is picked in the Sample library.

## Limits

- Bar starts come from beat accents only; there is no timbre or harmony model, so a song that does not accent beat 1 may need **Make bar start**.
- One constant tempo per file, between 60 and 200 bpm as detected (a correction can go from 20 to 400). Tempi above about 170 bpm can read at half speed, and below about 70 at double speed: use Halve or Double.
- One key per file. Chords come in five types only: major, minor, 7, maj7 and m7. No sus, dim or aug.
- Files longer than 10 minutes are refused with a message. They are never half-analysed.
- The detector was tested on synthetic click and chord material. Real mixes with weak drums, swing or tempo drift will score lower, so check uncertain values.
- Analysis does not change the sample, the project or the sampler zone.
