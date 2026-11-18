# Transpose and key change

Move music up or down by whole semitones: MIDI clips note by note, audio clips as a whole. Polyphonic note editing (changing single notes inside a chord of recorded audio) is not available.

![Transpose on an audio clip: interval +2, Apply, Stretch & pitch pitch field shows 2](images/transpose-audio.png)

## Use it

1. Select an **audio clip** or open a **MIDI clip** in the piano roll.
2. Open the **Transpose** group (Clip Inspector for audio; MIDI notes Inspector or the piano roll for MIDI).
3. Set the **Interval (semitones)** with the − / + buttons or by typing a whole number.
4. For MIDI only: optionally tick **Fold out-of-range notes by octaves** if a large interval would push notes outside 0–127.
5. Press **Apply**. One undo step undoes the change.

Audio transpose adds the interval to the clip's Stretch & pitch setting and uses the same render path (timing, warp markers and pitch correction stay). MIDI transpose moves every note of that clip and moves the clip's key with it.

![Transpose on a MIDI clip in the piano roll: fold checkbox and Apply](images/transpose-midi.png)

## Shortcuts

- **Ctrl K → Transpose…** focuses the interval field (open a clip first).

## Limits

- **Monophonic only for note-level audio pitch.** Per-note pitch editing of audio works on one note at a time (a voice or a solo instrument) through Pitch correction. Notes inside chords of recorded audio cannot be edited separately; transposing an audio clip always moves the whole clip.
- Whole semitones only. MIDI: up to ±48 in one step; audio: the clip's total pitch stays within ±24 semitones.
- MIDI notes must stay within 0–127. Mirage refuses a transpose that would push notes out of range, unless you choose to fold them by octaves.
- Drum clips are not transposed (each pitch is a different drum sound).
- Audio pitch changes have no formant preservation; large intervals change the character of voices.

## Evidence

Harness `planning/app/checks/r14-transpose.mjs` (audio + MIDI Apply, Ctrl K). Fixtures: `test/transpose.test.ts`.
