# Transpose and key change

Move music up or down by whole semitones: MIDI clips note by note, audio clips as a whole. Polyphonic note editing (changing single notes inside a chord of recorded audio) is not available.

## Use it

The transpose engine is built and tested; the **Transpose** controls are not in the app yet. Until they ship:

- **Audio clip:** select the clip, open **Stretch & pitch** in the Inspector, set **Pitch (semitones)** and press **Apply stretch**. Transpose uses this same render, so the result, undo and cache are identical.
- **MIDI clip:** in the piano roll, select all notes and move them up or down; set the clip's key under **Key and scale** in the piano roll.

When the Transpose controls ship, one step will:

1. Move every note of the chosen MIDI clips by the interval, as one undo step. A clip's key and scale move with it.
2. Add the interval to the pitch of the chosen audio clips (timing, warp markers and pitch correction are kept).

## Shortcuts

None yet.

## Limits

- **Monophonic only for note-level audio pitch.** Per-note pitch editing of audio works on one note at a time (a voice or a solo instrument) through Pitch correction. Notes inside chords of recorded audio cannot be edited separately; transposing an audio clip always moves the whole clip.
- Whole semitones only. MIDI: up to ±48 in one step; audio: the clip's total pitch stays within ±24 semitones.
- MIDI notes must stay within 0–127. Mirage refuses a transpose that would push notes out of range, unless you choose to fold them by octaves.
- Drum clips are not transposed (each pitch is a different drum sound).
- Audio pitch changes have no formant preservation; large intervals change the character of voices.

## Evidence

Engine and fixtures: `test/transpose.test.ts` (R14-transpose). No screenshot yet: the controls are not in the app.
