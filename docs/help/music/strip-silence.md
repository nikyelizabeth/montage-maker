# Strip silence

Remove quiet gaps inside selected audio clips by splitting at silent regions. This is experimental: turn on **Strip silence** under Settings → Labs (private-dev builds) once that Labs row is registered. It stays off by default until the 1.6.13 release ships it.

## Use it

1. Enable **Strip silence** in Settings → Labs (when available).
2. In Music Studio → Arrangement, select one or more audio clips that have waveform peaks (or analysis).
3. Open **Strip silence…** from the clip/edit menu (mounted when Labs is on).
4. Set **Threshold** (dB), **Min silence**, **Pre-roll**, **Post-roll** and **Fade**. The dialog shows a live preview of how many regions would be kept and how much silence would be removed.
5. **Apply** replaces the selected clips with the kept segments as **one undo step**. Source media files are not rewritten.

Protected projects still keep peaks and analysis encrypted; stripping only uses already-decoded peak data (or analysis RMS) in memory. No plaintext temp files are written.

## Shortcuts

No dedicated global shortcut yet. Use the arrangement clip menu when the Labs feature is mounted.

## Limits

- MIDI and empty clips are skipped.
- Without peaks or analysis, Apply stays disabled with an honest reason.
- Entirely silent clips are removed from the arrangement (still one undo with the rest of the selection).
- Detection uses peak envelopes (or analysis RMS), not sample-accurate DSP — fine for editing gaps; not a mastering gate.
