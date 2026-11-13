# Time stretch and pitch shift

Make an audio clip longer or shorter without changing its pitch, or change its pitch without changing its length. Music Studio, **Stretch & pitch** group in the Clip section of the Inspector.

![Stretch & pitch group of the Clip section: Stretch, Pitch, Quality, Apply stretch and Remove stretch on one row, with the summary line after stretching a 2 s clip to 4 s](images/clip-stretch.png)

## Stretch a clip

1. Click an audio clip in the arrangement, then open the **Clip** tab. The controls are in the **Stretch & pitch** group (click its title to fold or unfold it).
2. Set **Stretch (× length)**: 2 makes the clip twice as long, 0.5 half as long (0.25 to 4).
3. Set **Pitch (semitones)**: +12 is one octave up, −12 one octave down (−24 to +24, decimals allowed).
4. Choose **Quality**:
   - **Draft · Low CPU**: fastest; fine for speech and single voices.
   - **Normal · Medium CPU**: good for most material.
   - **High · High CPU**: best for chords and full mixes; sharp drum hits can soften slightly. Formants (the character of a voice) are not preserved when the pitch changes.
5. Press **Apply stretch**. The new audio is made in the Jobs list (where you can cancel it); when it is done the clip shows its new length and a line such as "Stretched 2.000 s → 4.000 s (192000 samples)".

**Remove stretch** plays the original audio again at its original length. **Undo** (Ctrl+Z) brings back the clip as it was before, in one step.

## What happens to your audio

- Your original file is never changed. The stretched audio is a new file the project keeps beside it; in a protected profile it is stored encrypted and nothing unencrypted is written on the way.
- Changing the settings again always starts from the original audio, so quality does not drop with repeated changes. Settings you used before on the same clip are reused instantly.
- Playback and **Mix as WAV** play the same stretched file, so the export sounds exactly like the preview.
- The clip keeps its start, gain and anchor; its fades and gain envelope are scaled to the new length.
- You can trim or split a stretched clip; stretching it again uses the matching part of the original audio.
- Clips longer than 5 minutes cannot be stretched; split them first.

## Warp markers

A project can hold warp markers on a stretched clip (points of the original audio pinned to points of the stretched clip, each section with its own speed). The Clip section shows how many a clip has. Placing them with the mouse and finding beats automatically are not available yet.
