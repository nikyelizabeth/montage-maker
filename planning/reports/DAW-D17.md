# DAW-D17 — Song format (AIFF/FLAC/MP3 + title tag); stems follow-up

Agent: claude (Sonnet 5.5)
Result: partial (formats done; stems moved to queue/3459b-DAW-D17b-stem-export.md)

## Journey status
Music mix export: Mix as WAV now offers WAV 16/24/32f, AIFF 16/24, FLAC 16/24, MP3 128-320 kbps and an optional title tag. Unit-level proof with real FFmpeg; not yet run through the in-app harness (no UI screenshot taken this session). No journey stage regressed (WAV path unchanged byte-for-byte: request without `container` is the old request).

## What / why
- `src/shared/audioRender.ts`: `container`/`kbps`/`title` in `RenderRequest` (validated, untrusted input), `aiffHeader` (80-bit rate, optional NAME), `swapPcm`, container-aware `outputFileProblem`, save-dialog filter/name helpers. AIFF/FLAC refuse 32-bit float with a message pointing to WAV.
- `src/main/audioEncode.ts` (new): `encodingSink(inner, opts)` runs the bundled FFmpeg (`-f wav` on stdin, encoded bytes on stdout, `-bitexact`, `-map_metadata -1`) and writes into the real sink (plain `.part`+rename or MMENC2 `ChunkedWriter`). No temp file, so protected output never has plaintext on disk; cancel/failure aborts the inner sink.
- `src/main/audioRender.ts`: AIFF header + byte swap in the pull loop; job stage text names the format.
- `src/main/audioPlaybackIpc.ts`: container-aware save dialog/extension check, encoder wrapping around the sink.
- `RenderMixDialog.tsx`: format list, MP3 quality, title field.
- Docs: help `music/export-wav.md`, `DAW-FEATURE-MATRIX.md` row H, `CODEC-LICENSING.md` (FLAC/MP3 rows), `MAP.md` regenerated.

## Licensing / capability review
Bundled FFmpeg already lists `flac` and `libmp3lame` (CODEC-LICENSING.md, audioQuality.ts). No new binary or library; same GPL FFmpeg used as a separate process. No legal conclusion; unchanged "needs legal review" status.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/audioEncode.test.ts test/audioRender.test.ts`: tests 16, pass 16, fail 0. Covers request validation, file names, AIFF header/80-bit rate/swap + FFmpeg reads it back (`pcm_s16be`), FLAC and MP3 round-trip (probe codec; MP3 duration within 0.15 s), identical FLAC bytes for identical input, cancel leaves no file, broken encoder fails with no file, protected path: only `p.flac.mmenc` exists, no `fLaC` in the raw file, decrypts to `fLaC`.
- Not run: full `npm test`/`build` (not the last commit of the task; stems remain), native tests, in-app harness.

## Known limits (documented in help page)
- FLAC from a pipe has no total sample count in STREAMINFO (duration unknown to probes; decodes fully).
- MP3: no Xing/gapless header (encoder delay not trimmed by players that ignore it). MP3 is lossy.
- No sample-rate conversion (project rate always).
- Menu item still reads "Mix as WAV…" (command rename left to the UX commands task).

## Not done / follow-up
Stems (per-track/group render, stem-sum null test, protected folder scan, Stems tab UI + help screenshots), harness check with screenshots of the new format list: `planning/queue/3459b-DAW-D17b-stem-export.md`.
