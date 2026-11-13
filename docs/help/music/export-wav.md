# Mix as audio file (WAV, AIFF, FLAC, MP3, stems)

**File → Export → Mix as audio file…** (Ctrl K: "mix", "mp3", "flac", "stems"; or click the mix estimate chip in the Music studio bar) renders the music arrangement through the audio engine as a background job. It does not export the video part of the project. The **?** button (next to the sample-rate line at the bottom of the dialog) repeats the short notes below: the mix is made the same way it plays; FLAC and MP3 are encoded by the bundled FFmpeg; protected projects and encrypted profiles save the file encrypted (`.mmenc`) and no unencrypted copy is written; stems keep each track's sends and effects; the project's sample rate is always used (shown as "Sample rate: 48 kHz (project)").

The window opens in **Normal** (pick *Audio only*, *Stems* or *Mix*, then Where, Length and Quality) or in the view you used last; **Advanced** holds every control listed below, and the **?** in the window's title row explains the two views. Both views edit the same choices, and the line at the bottom of the window always describes the file that will be rendered. See [Export: Normal and Advanced](../video/export-normal-advanced.md).

## Use it

1. Save the project and open **Mix as audio file…**. For the steps below choose **Advanced** (or pick a goal in Normal).
2. Under **Export as**, choose *One mix file* or a stems mode (see Stems).
3. Choose the format: WAV (16-bit, 24-bit or 32-bit float), AIFF (16 or 24-bit), FLAC (16 or 24-bit) or MP3 (128 to 320 kbps, under **MP3 quality**).
4. Choose the whole arrangement or a valid loop. For the whole arrangement, choose the tail after the last clip.
5. An optional title tag is written to the file; no project name, date or software string is added. Optional TPDF dither applies to 16-bit output.
6. Press **Choose file and render…** (or **Choose folder and render…** for stems). Follow progress/results in Jobs; closing the dialog does not cancel an already running job.
7. Verify the output and keep your saved editable project as well as the mix.

## Stems

Under **Export as**, choose *Stems: one file per track* (or *one file per folder or group*) to save separate files instead of one mix. The dialog shows how many files will be written (one per audible track or group, plus one if *Also save the full mix* is ticked). The title tag, if set, is the same for every stem. Pick a folder (the app asks; nothing else is written outside it). Each stem is the track rendered on its own with its own level, pan, effects and sends (so its reverb return is included); muted tracks and empty tracks are left out, and when some tracks are soloed only the soloed ones are saved (hover the file count to see this reminder). Files are named `Mix - 01 <track name>.<ext>`, with characters Windows does not allow replaced by `_`. Tick *Also save the full mix* to add `Mix - 00 Master`. The stems are rendered one after the other as separate jobs; cancelling one cancels the rest and removes the stems already written; if one fails the ones not started are cancelled. In a protected project every stem is saved encrypted (`.mmenc`) and no unencrypted audio is written. Because stems are summed before the master's effects, adding them up matches the full mix only when the master bus has no processing. Sample-rate conversion is not part of stems: the project's rate is always used.

![The Mix as audio file dialog set to Stems: one file per track, showing the file count](images/export-stems-dialog.png)

## Shortcuts

No dedicated export-mix shortcut is registered. Use the menu/current command search action.

## Limits and troubleshooting

WAV and AIFF are written by Montage Mirage from the engine's samples. FLAC and MP3 are encoded by the bundled FFmpeg while the mix is made (nothing is written to a temporary file). Because the encoder writes to a stream, FLAC files do not record their total length in the header (players still play them and decode every sample), and MP3 files have no gapless header, so the encoder's small start delay is not removed by players that ignore it. MP3 is lossy; use WAV, AIFF or FLAC for masters. Complete Music Video export comes later. Protected projects/encrypted profiles save encrypted audio with a `.mmenc` extension; this is not an ordinary plaintext WAV and must remain protected. No unencrypted fallback is written.

The built-in insert effects (EQ, filters, compressor, limiter, gate, delay, reverb) are rendered exactly as they play. If the dialog says unknown insert effects (saved by a newer version), more than 8 delay or reverb inserts, or non-audio processing are unsupported (groups, returns, sends, polarity and outputs are supported), rendering is disabled so the mix cannot silently omit it. Data remains saved. Use a version that actually supports the processing; do not strip the project to make the warning disappear unless you explicitly choose an undoable creative edit. A missing/locked source must be restored/unlocked through the normal project/profile path.

## Interface levels and evidence

The same safety refusal applies in every current view; planned Quick/Standard/Pro levels cannot bypass it. Real1280x800 harness8/8 verified the refusal and saved-data preservation on2026-11-06. This screenshot deliberately contains a saved unsupported-effects fixture.

![Real mix-export refusal for saved unsupported processing](images/export-refusal.png)
