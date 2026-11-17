# Mix as audio file (WAV, AIFF, FLAC, MP3, stems)

**File → Export → Mix as audio file…** (Ctrl K: "mix", "mp3", "flac", "stems"; or click the mix estimate chip in the Music studio bar) renders the music arrangement through the audio engine as a background job. It does not export the video part of the project. The **?** beside the **Audio** heading repeats the short notes below: the mix is made the same way it plays; FLAC and MP3 are encoded by the bundled FFmpeg; protected projects and encrypted profiles save the file encrypted (`.mmenc`) and no unencrypted copy is written; stems keep each track's sends and effects; another sample rate or mono is converted after the mix, with dither added last (TPDF at ±1 step when reducing to 16-bit).

![File › Export with Mix as audio file… and Export MIDI…](images/export-file-menu.png)

The window opens in **Normal** (pick *Audio only*, *Stems* or *Mix*, then Where, Length and Quality) or in the view you used last; **Advanced** holds every control listed below, and the **?** in the window's title row explains the two views. Both views edit the same choices, and the line at the bottom of the window always describes the file that will be rendered. See [Export: Normal and Advanced](../video/export-normal-advanced.md).

## Use it

1. Save the project and open **Mix as audio file…**. For the steps below choose **Advanced** (or pick a goal in Normal).
2. Under **Export as**, choose *One mix file* or a stems mode (see Stems).
3. Choose the format: WAV (16-bit, 24-bit or 32-bit float), AIFF (16 or 24-bit), FLAC (16 or 24-bit) or MP3 (128 to 320 kbps, under **MP3 quality**). To get the same mix in more formats at once, tick up to three under **Also save as** (see [Several formats at once](#several-formats-at-once)).
4. Under **Sample rate**, keep the project rate (for example "48 kHz (project)") or pick 44.1, 48, 88.2, 96, 176.4 or 192 kHz. Under **Channels**, choose *Stereo* or *Mono (left and right averaged)*. See [Sample rate, mono and dither](#sample-rate-mono-and-dither).
5. Choose the whole arrangement or a valid loop. For the whole arrangement, choose the tail after the last clip.
6. Under **Metadata**, fill in any tags you want in the file: title, artist, album, year, track number, genre, ISRC and comment (see [Metadata tags](#metadata-tags)). Empty fields are not written, and no project name, date or software string is ever added. Optional TPDF dither applies to 16-bit output.
7. Press **Choose file and render…** (or **Choose folder and render…** for stems). Follow progress/results in Jobs; closing the dialog does not cancel an already running job.
8. Verify the output and keep your saved editable project as well as the mix.

## Sample rate, mono and dither

With the project rate and *Stereo* the file holds exactly the engine's samples, as before. When you pick another rate or *Mono*, the engine still renders at the project rate in full 32-bit float precision; Montage Mirage then folds to mono (if chosen), converts the rate with a high-quality resampler (flat within 0.05 dB up to 18 kHz, more than 90 dB rejection of anything above the new Nyquist frequency), and only then rounds to 16 or 24 bit, adding the TPDF dither last if you ticked it. The same project always gives the same file. MP3 goes up to 48 kHz; choosing MP3 with a higher rate selected switches back to the project rate. Real-time bounces stay at the project rate in stereo. Stems use the same rate and channel choice as the mix.

![Mix as audio file, Advanced: WAV 16-bit with dither, Sample rate 44.1 kHz, Channels Mono; the footer reads "WAV 16-bit 44.1 kHz mono · whole song"](images/export-rate-mono.png)

Converting can raise brief peaks between samples a little; if the Jobs list warns that the mix was clipped, lower the master by a dB or two and render again.

## Metadata tags

The **Metadata** group in Advanced holds the tags. Each format stores what it can:

| Tag | WAV | AIFF | FLAC | MP3 |
|---|---|---|---|---|
| Title | yes | yes | yes | yes |
| Artist | yes | yes | yes | yes |
| Album, Year, Track number, Genre | yes | no | yes | yes |
| ISRC | no | no | yes | yes |
| Comment | yes | yes | yes | yes |

- **Year** is four digits (2026). **Track number** is 1 to 999. **ISRC** is the 12-character recording code from your distributor or label; you may type it with hyphens (GB-ABC-26-00001), and it is saved without them.
- AIFF text keeps plain letters only; other characters such as ü become `?`. Choose WAV or FLAC if the names need accents.
- WAV tags use the standard RIFF INFO list, which has no ISRC field. Use FLAC or MP3 when the file must carry its ISRC.
- If a Year, Track number or ISRC is not valid, the message appears in red under that field as soon as you leave it. If you press the render button anyway, the dialog moves to the first wrong field and puts the cursor in it; nothing is rendered until it is fixed or emptied.
- In stems, every stem gets the same tags.
- In a protected project the tags are inside the encrypted `.mmenc` file like the audio.

![Mix as audio file, Advanced, Metadata group: Title on its own row, Artist and Album side by side, Year, Track number and ISRC side by side, then Genre and Comment; the footer reads "FLAC 16-bit · whole song"](images/export-metadata.png)

![The same group after pressing render with Year "26": the Year field has a red border and the message "The year must be four digits." under it](images/export-metadata-invalid-year.png)

## Stems

Under **Export as**, choose *Stems: one file per track* (or *one file per folder or group*) to save separate files instead of one mix. The dialog shows how many files will be written (one per audible track or group, plus one if *Also save the full mix* is ticked). The metadata tags, if set, are the same for every stem. Pick a folder (the app asks; nothing else is written outside it). Each stem is the track rendered on its own with its own level, pan, effects and sends (so its reverb return is included); muted tracks and empty tracks are left out, and when some tracks are soloed only the soloed ones are saved (hover the file count to see this reminder). Files are named `Mix - 01 <track name>.<ext>`, with characters Windows does not allow replaced by `_`. Tick *Also save the full mix* to add `Mix - 00 Master`. The stems are rendered one after the other as separate jobs; cancelling one cancels the rest and removes the stems already written; if one fails the ones not started are cancelled. In a protected project every stem is saved encrypted (`.mmenc`) and no unencrypted audio is written. Because stems are summed before the master's effects, adding them up matches the full mix only when the master bus has no processing. Stems are written at the sample rate and channel choice picked for the mix. For film and video post, *Stems: dialogue, music and effects* saves three stems by role instead; see [Stems by role](dme-stems.md).

![Mix as audio file, Advanced: Stems one file per track, Format WAV 24-bit, file count beside Export as, Sample rate and Channels, footer summarising the render](images/export-stems-dialog.png)

## Several formats at once

**Also save as** (Advanced, under **Format**) adds up to three more formats of the same render, for example a WAV 24-bit master, a FLAC 16-bit copy and an MP3 for sharing. Every format uses the same range, tags, sample rate and channels; the **Add dither when reducing to 16-bit** box applies to every 16-bit file, and **MP3 quality** to the MP3. The line at the bottom of the window lists all formats ("WAV 24-bit + FLAC 16-bit + MP3 192 kbps · whole song"). With three extras chosen the other boxes are greyed until you untick one (point at a greyed box to see why). When the sample rate is above 48 kHz, MP3 cannot be added (MP3 goes up to 48 kHz). Extra formats are an Advanced choice: choosing a goal (or **Reset to recommended**) in Normal clears them and renders just that goal's format.

- **One mix file:** the main file gets the name you choose in the save dialog; the others are saved next to it with the same name and their own extension (`Song.wav`, `Song.flac`, `Song.mp3`). When two formats share an extension, the format is added in brackets: `Song (16-bit).wav`. An extra file that already exists is never overwritten: the dialog says so and nothing is rendered; choose another name or untick that format.
- **Stems:** every stem is saved in every format in the chosen folder (`Mix - 01 Drums.wav`, `Mix - 01 Drums.flac`, …); the file count beside **Export as** counts them all.
- All files are one batch in Activity and Jobs, rendered one after the other ("Mix as WAV 24-bit", "Mix as FLAC 16-bit", …). Cancelling one cancels the rest and removes the files of that batch already written; if one fails, the ones not started are cancelled.
- Each format is made from the same engine samples: a FLAC holds exactly the samples of the WAV at the same bit depth (checked bit for bit in the tests). In a protected project every file is saved encrypted (`.mmenc`).

![Mix as audio file, Advanced: Format WAV 24-bit with FLAC 16-bit and MP3 ticked under "Also save as (up to 3)"; the footer reads "WAV 24-bit + FLAC 16-bit + MP3 192 kbps · whole song"](images/export-also-save-as.png)

![The same dialog set to Stems: one file per track with FLAC 24-bit ticked; the count reads "4 files" for two tracks in two formats](images/export-stems-formats.png)

## Long WAV files and channel layout

- **Past 4 GB:** a classic WAV file holds at most 4 GB (about 3 hours of 32-bit float stereo at 48 kHz). A longer WAV render is saved as **RF64**, the standard long form of WAV, with no extra step. Most audio editors read RF64; a few older programs only read classic WAV and may refuse it. AIFF, FLAC, MP3 and real-time bounces keep the 4 GB limit; the dialog says so before rendering. Shorter files stay classic WAV, exactly as before.
- **Mono and stereo** files are written exactly as before.
- **More channels:** when a render has more than two channels, the WAV records which speaker each channel belongs to (the standard WAV channel mask), and puts the channels in the order other apps expect: 5.1 as L R C LFE Ls Rs; 7.1 as L R C LFE, rear left/right, side left/right; 7.1.4 adds top front and top back left/right. A layout with a speaker the standard has no name for (wide, top middle) is saved with unassigned channels. Every multichannel WAV also holds a short layout note naming each channel; other apps ignore it.
- Today the mix itself is stereo: a surround master is folded to stereo for export (see [Surround panner](surround-panner.md)). The multichannel file layout above is what a surround render will use once the engine renders surround channels.

MIDI is exported separately with **File → Export → Export MIDI…** (tempo map, time signatures, track names, notes and controllers; see [Import and export MIDI files](midi-files.md)). A single package of stems + MIDI + a description file for other apps is not available yet.

## Shortcuts

| Action | Where |
|---|---|
| Open Mix as audio file… | **File › Export › Mix as audio file…** |
| Same command | Ctrl K → type `mix`, `stems`, `flac` or `mp3` |
| Estimate chip | Music studio bar (opens the same window) |

No dedicated single-key shortcut is registered for the mix export.

## Limits and troubleshooting

WAV and AIFF are written by Montage Mirage from the engine's samples. FLAC and MP3 are encoded by the bundled FFmpeg while the mix is made (nothing is written to a temporary file). FLAC files record their exact length; because the encoder writes to a stream, their checksum (MD5) field stays empty, and MP3 files have no gapless header, so the encoder's small start delay is not removed by players that ignore it. MP3 is lossy; use WAV, AIFF or FLAC for masters. Complete Music Video export comes later. Protected projects/encrypted profiles save encrypted audio with a `.mmenc` extension; this is not an ordinary plaintext WAV and must remain protected. No unencrypted fallback is written.

The built-in insert effects (EQ, filters, compressor, limiter, gate, delay, reverb) are rendered exactly as they play. If the dialog says unknown insert effects (saved by a newer version), more than 8 delay or reverb inserts, or non-audio processing are unsupported (groups, returns, sends, polarity and outputs are supported), rendering is disabled so the mix cannot silently omit it. Data remains saved. Use a version that actually supports the processing; do not strip the project to make the warning disappear unless you explicitly choose an undoable creative edit. A missing/locked source must be restored/unlocked through the normal project/profile path.

## Interface levels and evidence

The same safety refusal applies in every current view; planned Quick/Standard/Pro levels cannot bypass it. Real1280x800 harness8/8 verified the refusal and saved-data preservation on2026-11-06. This screenshot deliberately contains a saved unsupported-effects fixture.

![Real mix-export refusal for saved unsupported processing](images/export-refusal.png)
