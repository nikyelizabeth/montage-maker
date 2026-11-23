# Podcast interview setup

Map two speaker tracks, set the podcast loudness target, and write chapter markers. Recording and publishing are out of scope for this stage.

## Steps

1. Open a Video project that already has two audio tracks (for example two interview mics or stems). Nothing in this dialog records audio.
2. Press **Ctrl K**, type *Podcast interview*, press Enter.
3. Under **Speakers**, assign Speaker 1 and Speaker 2 to those tracks. Nudge **-1 dB** / **+1 dB** if one side is loud.
4. Under **Levels**, choose **Measure mix**, then **Set podcast target** (-16 LUFS / -1 dBTP). Undo restores the previous normalize setting.
5. Under **Chapters**, keep or edit the `m:ss Title` lines. Use **Add line at playhead** if needed, then **Apply chapters**. Markers are ordinary project markers (one undo step; existing markers are not removed).
6. Choose **Done**. Export the video if you want chapters in the file container; hosting/upload is not built into the app.

## Limits

- No podcast publish or hosting from Mirage.
- No camera multicam interview export from this dialog.
- Chapters are typed, not auto-detected from speech.

## Related

- [Podcast interview](../video/podcast-interview.md)
- [Subclips and chapter markers](../video/subclips-and-chapters.md)
