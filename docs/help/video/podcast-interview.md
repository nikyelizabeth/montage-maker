# Podcast interview

Map two speaker tracks, set a podcast loudness target, and write chapter markers from one dialog. No recording starts, and nothing is published to a host.

**Where:** Video Studio → **Ctrl K** → **Podcast interview…** (`podcast.open`). The command is held from automation; use Command Search or the in-app path above.

![Podcast interview: Speakers, Levels and Chapters](images/ca-podcast-mirage.png)

## Speakers

1. Open the dialog. **Speakers** shows two slots.
2. For each slot, pick one of the project’s existing audio tracks. Picking a track also sets its role to narration.
3. Empty slots say **No track yet**. A track whose file is missing is marked **File missing** and is left alone.
4. When a slot is ready, use **-1 dB** / **+1 dB** to nudge that track’s gain (clamped; each nudge is one undo step).

Nothing here captures audio or starts the audio service. Use ordinary project tracks you already have.

## Levels

1. The shared podcast target is **-16 LUFS**, true peak at most **-1 dBTP**.
2. Choose **Measure mix** to see the predicted change for the mix the preview plays.
3. Choose **Set podcast target** to write the loudness normalize on the mix (one undo step). The button shows **Target set** when it is already applied.

Per-speaker automatic loudness measurement is not built; balance speakers with the dB nudges.

![Levels: measure mix and set podcast target](images/ca-podcast-levels.png)

## Chapters

1. Under **Chapters**, enter one line per chapter as `m:ss Title` (for example `0:00 Intro`). Lines are seeded from existing markers when the dialog opens.
2. The hint shows how many markers will be added, renamed or left unchanged, and flags YouTube chapter-rule warnings when they apply.
3. **Add line at playhead** appends a line at the current playhead time.
4. **Apply chapters** writes ordinary project markers in one undo step. Existing markers are never removed by this dialog; chapters export with MP4/MKV as before.

![Chapters as m:ss Title lines](images/ca-podcast-chapters.png)

## Limits

- Camera multicam export for interviews and podcast **publish / hosting** are not available.
- Chapters are typed; they are not auto-detected from speech.
- Protected projects keep markers and mix settings encrypted with the project as usual.

## Related

- [Subclips and chapter markers](subclips-and-chapters.md)
- [Automatic captions](../settings/captions.md)
- Tutorial: [Podcast interview setup](../tutorials/podcast-interview.md)
