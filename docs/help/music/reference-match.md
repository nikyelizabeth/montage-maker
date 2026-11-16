# Reference match

**Reference match** compares your mix with a finished recording you like (the *reference*) and suggests master moves that bring the mix closer to it: tonal balance, loudness and stereo width. You choose which moves to try; **Preview moves** applies them as one Undo step.

Open **Mixer › Tools › Mastering** and scroll to **Reference match**.

![Reference match in the Light theme: Capture mix while playing and Mix from file…, the comparison table with its Measure / Reference vs mix header (Low end +4.6 dB, Air -7.5 dB, Loudness +4.0 dB, Width +10.1 dB), the Gentle / Normal / Full strength choice, the four suggested moves as one line each with a tick box and an i button, Preview moves and Undo match](images/reference-match.png)

## Steps

1. **Choose reference…** and pick an audio file (WAV, FLAC, MP3, AAC/M4A, OGG). The first 10 minutes are measured.
2. Measure the mix, either way:
   - **Capture mix while playing**: turns on *Loudness and scopes* and listens to the master output while you play. Play the loudest typical part (a chorus) for at least a few seconds, then **Stop capture**. Silent moments are skipped.
   - **Mix from file…**: a bounce of your mix (File › Export › Mix as…).
3. Read the comparison and the suggested moves. Each move's **i** button explains why it is suggested. Untick a move you do not want.
4. **Preview moves**, then play. **Undo match** (or **Ctrl Z**) takes the whole step back.

| Line | What it means |
|---|---|
| **Low end … Air** | How much more (+) or less (−) of each frequency region the reference has, **relative to its own total level**, so a louder reference does not count as "more of everything". Regions: low end 20–100 Hz, low mids 125–400 Hz, mids 500 Hz–1.6 kHz, upper mids 2–3.15 kHz, presence 4–8 kHz, air 10–20 kHz. |
| **Loudness** | Integrated loudness difference (LUFS, the standard gated measurement). |
| **Width (side)** | How much more side (left minus right) the reference has against its mid. |
| **Mix crest vs reference** | How much further the mix's peaks sit above its average level. Positive: the mix is more dynamic / less limited. |
| **Strength** | Gentle (about a third), Normal (about two thirds) or Full (the whole difference). Different songs rarely want a full match. |

## What Preview changes

All moves go to **Master** as ordinary, undoable settings:

- Tonal moves set a **Parametric EQ** on Master (low shelf 80 Hz, bells at 250 Hz, 1 kHz, 2.5 kHz, 6 kHz, high shelf 12 kHz, at most ±6 dB each). Previewing again re-uses the same EQ instead of adding another.
- A width move sets a **Utility** on Master (width 50–150 %). Check your mix in mono after widening.
- Both are placed **before a master limiter** when there is one, so the limiter still catches the peaks.
- A loudness move changes the **master volume**, but never pushes the mix peak above −1 dBFS. When the reference is louder than that allows, the move says how much a limiter on Master would have to add.
- A difference in dynamics is advice only (nothing is applied).

You can open the EQ and Utility on the Master strip to fine-tune them like any other effect.

## Privacy and limits

- The reference and mix measurements stay in memory while the panel is open; nothing is saved to the project, the disk or a cache. Only the moves you preview become project settings.
- The reference is measured, not played: listening to the reference through Montage Mirage (A/B playback) is not ready yet.
- The suggestions are starting points from measurements, not a finished master. Trust your ears.
- Music Studio is behind the development `musicStudio` flag.
