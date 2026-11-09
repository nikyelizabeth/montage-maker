# Export a WAV mix

**File → Export → Mix as WAV…** renders the music arrangement through the audio engine as a background job. It does not export the video part of the project.

## Use it

1. Save the project and open **Mix as WAV…**.
2. Choose the whole arrangement or a valid loop. For the whole arrangement, choose the tail after the last clip.
3. Choose the format: WAV (16-bit, 24-bit or 32-bit float), AIFF (16 or 24-bit), FLAC (16 or 24-bit) or MP3 (128 to 320 kbps). Optional TPDF dither applies to 16-bit output. An optional title tag is written to the file; no project name, date or software string is added. The project sample rate is used.
4. Choose the file and render. Follow progress/results in Jobs; closing the dialog does not cancel an already running job.
5. Verify the output and keep your saved editable project as well as the mix.

## Stems

Under **Files**, choose *Stems: one file per track* (or *one file per folder or group*) to save separate files instead of one mix. Pick a folder (the app asks; nothing else is written outside it). Each stem is the track rendered on its own with its own level, pan, effects and sends (so its reverb return is included); muted tracks and empty tracks are left out. Files are named `Mix - 01 <track name>.<ext>`, with characters Windows does not allow replaced by `_`. Tick *Also save the full mix* to add `Mix - 00 Master`. The stems are rendered one after the other as separate jobs; cancelling one cancels the rest and removes the stems already written; if one fails the ones not started are cancelled. In a protected project every stem is saved encrypted (`.mmenc`) and no unencrypted audio is written. Because stems are summed before the master's effects, adding them up matches the full mix only when the master bus has no processing. Sample-rate conversion is not part of stems: the project's rate is always used.

## Shortcuts

No dedicated export-mix shortcut is registered. Use the menu/current command search action.

## Limits and troubleshooting

WAV and AIFF are written by Montage Mirage from the engine's samples. FLAC and MP3 are encoded by the bundled FFmpeg while the mix is made (nothing is written to a temporary file). Because the encoder writes to a stream, FLAC files do not record their total length in the header (players still play them and decode every sample), and MP3 files have no gapless header, so the encoder's small start delay is not removed by players that ignore it. MP3 is lossy; use WAV, AIFF or FLAC for masters. Stems and complete Music Video export come later. Protected projects/encrypted profiles save encrypted audio with a `.mmenc` extension; this is not an ordinary plaintext WAV and must remain protected. No unencrypted fallback is written.

If the dialog says saved insert effects or non-audio processing are unsupported (groups, returns, sends, polarity and outputs are supported), rendering is disabled so the mix cannot silently omit it. Data remains saved. Use a version that actually supports the processing; do not strip the project to make the warning disappear unless you explicitly choose an undoable creative edit. A missing/locked source must be restored/unlocked through the normal project/profile path.

## Interface levels and evidence

The same safety refusal applies in every current view; planned Quick/Standard/Pro levels cannot bypass it. Real1280x800 harness8/8 verified the refusal and saved-data preservation on2026-11-06. This screenshot deliberately contains a saved unsupported-effects fixture.

![Real mix-export refusal for saved unsupported processing](images/export-refusal.png)
