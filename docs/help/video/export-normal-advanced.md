# Export: Normal and Advanced

The Export window has two views of the **same** settings. Switch with **Normal | Advanced** in the window's title row; the switch is in the same place in both views. The view you used last opens next time (Quick mode always opens Normal). Nothing is lost when you switch: both views change the same export settings.

Open it the usual way: **File › Export…**, the **Export** button in the studio bar, or the export estimate chip. In the Music studio, **Export mix** (File › Export › Mix as audio file…) opens the Music version of the same window.

## Normal: start from what the file is for

![Export window, Normal view](images/export-normal.png)

1. **What's it for?** Pick a card: Share online, Play anywhere, Another editor, Best quality, Archive. Music Video projects also show Audio only, Stems and Mix.
2. **Where / Size / Quality** change with the card: for example YouTube, a vertical Shorts/Reels size or a TV; *Same as project* or a standard size; Smaller file, Balanced or Best.
3. The **summary** says what will be made (format, size, frame rate, about how big the file will be and how long it takes, graphics card or CPU), who it suits, and whether this PC has passed a test export of that format (**✓ Tested on this PC**). **Why this?** explains the choice in a sentence or two.
4. **Save to**, **What to export** (Whole, Part, Each panel) and **Before you export** work as before. For From/To ranges, equal parts or panel choices, use the link to Advanced › Range and parts.

Good to know:
- The bottom line of the window shows the estimate in one line (for example *≈ 210 MB · about 1 min · 61 GB free*). **Estimate details** opens the full breakdown (time per stage, size per file, disk space per drive, and *Measure a short sample*). Opening the window from the estimate chip shows the details straight away. If a drive is short of space, the warning and its buttons are shown in the window even with the details closed.
- Only formats this build includes **and** this PC has passed a test export for are recommended. A card that can't be offered is removed and listed once under the cards with the reason (for example, *Audio only: sound-only files come from the Music engine, which this project does not use*). Where a new test could help there is **Run the test again**. While the PC is still being tested a card says *Checking this PC…*.
- Picking a card is one undo step, **Export settings**.
- If you changed something in Advanced that no card makes (for example HDR or a custom size), Normal shows **● Custom settings** and the true summary of your settings. It never overwrites them; **Reset to recommended** goes back to the last card you picked.
- **Same as last time** puts back the settings the window opened with (your last export's). **My presets** lists your saved presets.

## Advanced: every setting, grouped

![Export window, Advanced view](images/export-advanced.png)

Sections: Format and encoder, Video, Audio, Colour and HDR, Range and parts, Several videos, After export, Presets. A **!** next to a section means something there stops the export. **Show technical summary** lists the resolved settings (container, codec, size, frame rate, encoder quality, audio, colour, which test export passed). It is read-only. **Before you export** (the project checks) is below the sections. For a quick YouTube, phone or TV setup, use Normal's cards and **Where**.

### Uses Windows encoder (release builds)

![H.264 with the Uses Windows encoder badge](images/export-os-encoder-badge.png)

In release builds, **MP4 · H.264** shows **Uses Windows encoder**: its picture and its AAC sound are made by the encoders built into Windows (Media Foundation), not by encoders inside Montage Mirage. The **i** next to it lists the pros (the operating system handles the patent licence, it is usually hardware-accelerated, the files play everywhere) and the cons (fewer quality controls, quality varies by PC and graphics driver, not available on Linux). Good to know in release builds:
- AAC sound is 96, 128, 160 or 192 kbps (the Windows encoder's choices), at 44.1 or 48 kHz, stereo. A 5.1 source is mixed down to stereo.
- H.265 (HEVC) and the Edit master (MOV) are not offered; MP3 files can't be made (choose M4A, WAV or FLAC). Split / Trim says so when it would have to re-encode one of these in its own format.
- Development and tester builds keep their other encoders and show no badge.

Settings that need more work in the export engine (for example rate control, bitrate, keyframes, captions, chapters, video metadata) are not shown until they work.

## Music: Mix as audio file

![Mix as audio file, Normal view](images/export-mix-normal.png)

Normal offers **Audio only** (MP3 or FLAC), **Stems** (one file per track or per group) and **Mix** (for mastering, release master 24-bit, or CD 16-bit with dither), plus **Length** (whole song, or the loop range) and **Quality**. Advanced shows every mix control: export as mix or stems, format and bit depth, MP3 rate, dither, also save the full mix, what to render and tail, and the title tag. The line at the bottom of the window always describes the file that will be rendered. See also [Mix as audio file](../music/export-wav.md).
