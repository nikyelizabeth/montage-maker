# Time stretch and pitch shift

Make an audio clip longer or shorter without changing its pitch, or change its pitch without changing its length. Music Studio, **Stretch & pitch** group in the Clip section of the Inspector.

![Stretch & pitch group of the Clip section: Stretch, Pitch, Quality, Apply stretch, Remove stretch and Add marker on one row, with the summary line after stretching a 2 s clip to 5 s](images/clip-stretch.png)

## Stretch a clip

1. Click an audio clip in the arrangement, then open the **Clip** tab. The controls are in the **Stretch & pitch** group (click its title to fold or unfold it).
2. Set **Stretch (× length)**: 2 makes the clip twice as long, 0.5 half as long (0.25 to 4).
3. Set **Pitch (semitones)**: +12 is one octave up, −12 one octave down (−24 to +24, decimals allowed).
4. Choose **Quality**:
   - **Draft · Low CPU**: fastest; fine for speech and single voices.
   - **Normal · Medium CPU**: good for most material.
   - **High · High CPU**: best for chords and full mixes; sharp drum hits can soften slightly. Formants (the character of a voice) are not preserved when the pitch changes.
5. Press **Apply stretch**. The new audio is made in the Jobs list (where you can cancel it); when it is done the clip shows its new length and a line such as "Stretched 2.000 s → 4.000 s (192000 samples)".

If the audio engine is not running, Apply stretch explains that nothing was changed and asks you to check **Audio** in the status bar, then try again.

**Remove stretch** plays the original audio again at its original length. **Undo** (Ctrl+Z) brings back the clip as it was before, in one step.

## What happens to your audio

- Your original file is never changed. The stretched audio is a new file the project keeps beside it; in a protected profile it is stored encrypted and nothing unencrypted is written on the way.
- Changing the settings again always starts from the original audio, so quality does not drop with repeated changes. Settings you used before on the same clip are reused instantly.
- Playback and **Mix as WAV** play the same stretched file, so the export sounds exactly like the preview.
- The clip keeps its start, gain and anchor; its fades and gain envelope are scaled to the new length.
- You can trim or split a stretched clip; stretching it again uses the matching part of the original audio.
- Clips longer than 5 minutes cannot be stretched; split them first.

**Edit › Music clip › Stretch and pitch…** (or Ctrl K, "Stretch and pitch") jumps to the Stretch field of the selected clip.

## Warp markers

A warp marker pins one moment of the original audio to a time in the stretched clip, so you can make one part faster and another slower (for example to land a hit on the beat). Each part between markers gets its own speed.

![Stretch & pitch with one warp marker being edited: "Marker 1 · Original 0.5 s · Plays at (s)" set to 1.5 and Stretch to 2.5×, Apply stretch ready](images/clip-stretch-warp.png)

1. Stretch the clip first (**Apply stretch**), so markers have a stretched clip to work on.
2. Put the playhead on the moment you want to move (it must be inside the clip) and press **Add marker**. The marker is placed where that moment plays now, so nothing moves yet. Its row appears below (scrolled into view, with its time field ready to type in); the field's label shows the moment in the original audio ("Marker 1 · Original 0.5 s · Plays at (s)").
3. Type when that moment should play in that field, counted from the start of the clip. You can also change **Stretch** at the same time; the clip's total length still follows Stretch.
4. Press **Apply stretch**. The audio is made again from the original, with each part at its own speed.

**Remove marker** takes a marker out (press **Apply stretch** to hear it). Markers must stay in order and inside the clip, and no part may be faster or slower than 0.25× to 4×; if a time breaks that, the row says why and Apply stretch waits until it is fixed. Markers work on a whole stretched clip; on a trimmed or split part, Add marker is unavailable (its tooltip says why). Placing markers by dragging in the arrangement and finding beats automatically are not available yet.

## Quality modes compared

The three modes were measured against ideal versions of synthetic test sounds (a voice-like sound, a chord and a drum loop) at 0.5×, 0.8×, 1.25×, 2× and ±12 semitones:

- **High** is the most accurate for chords and voices (pitch within 0.2 cents) and is the right choice for music.
- **Draft** keeps drum hits the sharpest and is the fastest; good for speech, drums and quick previews.
- **Normal** sits in between; at large stretches drum hits can move by about 10 ms.

The full numbers and how they were measured are in the time-stretch comparison (docs/spec/time-stretch-comparison.md).
