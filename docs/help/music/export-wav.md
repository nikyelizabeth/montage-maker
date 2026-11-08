# Export a WAV mix

**File → Export → Mix as WAV…** renders the music arrangement through the audio engine as a background job. It does not export the video part of the project.

## Use it

1. Save the project and open **Mix as WAV…**.
2. Choose the whole arrangement or a valid loop. For the whole arrangement, choose the tail after the last clip.
3. Choose16-bit,24-bit or32-bit float WAV. Optional TPDF dither applies to16-bit output. The project sample rate is used.
4. Choose the file and render. Follow progress/results in Jobs; closing the dialog does not cancel an already running job.
5. Verify the output and keep your saved editable project as well as the mix.

## Shortcuts

No dedicated export-mix shortcut is registered. Use the menu/current command search action.

## Limits and troubleshooting

Only WAV mix export is available here; FLAC,MP3,stems and complete Music Video export come later. Protected projects/encrypted profiles save encrypted audio with a `.mmenc` extension; this is not an ordinary plaintext WAV and must remain protected. No unencrypted fallback is written.

If the dialog says saved insert effects or non-audio processing are unsupported (groups, returns, sends, polarity and outputs are supported), rendering is disabled so the mix cannot silently omit it. Data remains saved. Use a version that actually supports the processing; do not strip the project to make the warning disappear unless you explicitly choose an undoable creative edit. A missing/locked source must be restored/unlocked through the normal project/profile path.

## Interface levels and evidence

The same safety refusal applies in every current view; planned Quick/Standard/Pro levels cannot bypass it. Real1280x800 harness8/8 verified the refusal and saved-data preservation on2026-11-06. This screenshot deliberately contains a saved unsupported-effects fixture.

![Real mix-export refusal for saved unsupported processing](images/export-refusal.png)
