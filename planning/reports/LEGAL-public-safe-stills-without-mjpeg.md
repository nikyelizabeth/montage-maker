# LEGAL-public-safe-stills-without-mjpeg — report

Agent: claude-opus (Claude Opus 5.5)
Result: done
Release: 1.6.11 · Lane A

## Journey status
No journey regressed. Media-tab thumbnails/frame strips now work with the public-safe packaged FFmpeg (they failed before); private builds are unchanged (args pinned).

## What / why
The public-safe FFmpeg (release builds) has no `mjpeg` or `gif` encoder (not on the allow-list; allow-list untouched). Every FFmpeg-made JPEG still failed in a public-safe build.

- `src/main/encoderArgs.ts`: `jpegStillArgs(q, out, profile)` — private returns today's exact mjpeg args (`-q:v q -threads 1 -update 1 <file>` / `... -f image2pipe -c:v mjpeg pipe:1`); public-safe returns `STILL_PNG_PIPE` (`-pix_fmt rgb24 -threads 1 -f image2pipe -c:v png pipe:1`). `jpegQualityFor(q)` maps mjpeg q to sharp quality (2→90, 3→85, 5→75). `benchStillArgs(profile)` (private `-q:v 3` .jpg / public-safe png .png). `assertGifEncoder` + `GIF_NOT_IN_BUILD`.
- New `src/main/stillFrame.ts`: `ffmpegJpegBuffer` / `ffmpegJpegFile` — private runs the mjpeg args unchanged; public-safe reads the PNG from stdout and sharp re-encodes JPEG (buffer zeroed after use). Cache names (`<hash>.jpg`, `.jpg.enc`, `.jpg.mmenc`), encryption format and mime unchanged; no migration. Protected inputs still never produce a plaintext file (stdout only).
- Routed: `thumbs.ts` (file + protected pipe), `frameStrip.ts` (pipe + file), `customThumb.ts`, `projectPreviews.ts` home frame, `homeBackground.ts` (profile branch; private keeps its own arg order), `library/embedder.ts` `frameArgs(…, profile)` (public-safe uses PNG bytes directly; the embed service decodes with sharp), `benchmark.ts` photos (PNG files in public-safe).
- Checkpoint 3 audit (grep-backed): the only other implicit encoder was Convert → animated GIF (`convert.ts` videoToGif, implicit `gif` encoder) → refused in public-safe with a reason. Split Motion-JPEG/MPEG-4 keep-format stays refused (unchanged). `images.ts`/`bgSegments.ts` use the mjpeg DECODER (sharp-made JPEG piped into FFmpeg), not an encoder; their INTERNAL_ENCODER_USES rows were wrong and were replaced by the real still sites. Demo gradient `.png` uses the allowed png encoder; covers use stream copy; proxies/convert images use sharp.
- `INTERNAL_ENCODER_USES` updated; `docs/CODEC-LICENSING.md` "Open blocker" bullet replaced by the routing description; MAP regenerated.

## Commits
- 569db7d0f cp1-3 (code, tests, docs, MAP)
- cp4: this report + follow-up queue file (commit after this report)

## Tests (real output)
- `npm run typecheck` → clean (`tsc --noEmit`, no errors).
- `node --import ./test/ts-hooks.mjs --test test/publicSafeMainCallSites.test.ts test/embedder.test.ts test/codecBackends.test.ts` → tests 44, pass 44, fail 0. Includes: private still args pinned byte-identical; public-safe still/library/benchmark args only allow-listed encoders; grep-backed site list (`'-q:v'`, `'-c:v', 'mjpeg'`, `palettegen` in src/main = exactly the 7 listed files); real encode of thumbnail, frame-strip tile, custom thumbnail, home preview frame, home background, library frame and benchmark photos through `vendor/ffmpeg-public-safe/ffmpeg.exe` (PNG out → sharp JPEG `ffd8ff`), and that binary has png but no mjpeg/gif.
- `test/mediaTabPreviewsPackaged.test.ts` (dist/win-unpacked = public-safe, diagnostic `profile public-safe`) → 4/4 pass (was 2/4); new `test/mediaTabPreviewsPrivate.test.ts` (same checks on `vendor/ffmpeg/ffmpeg.exe`, diagnostic `profile private`) → 4/4 pass. Thumbnails asserted to be real JPEG bytes in both.
- sealedWiring, ffmpegProtocolWhitelist, homeCustomizeDragHide, browser-nonblocking + both previews → 27/27.
- Full `npm test` → tests 4804, pass 4797, fail 0, cancelled 0, skipped 7.
- `npm run build` → built (main, preload, renderer) with no errors.

## In-app checks
None: no UI change (main-process encoder routing only; covered by real-binary tests).

## Decisions (Claude/Codex decision)
- New file `src/main/stillFrame.ts` outside the listed Owns: a shared runtime helper was needed by 5 owned sites and could not live in thumbs.ts (customThumb ↔ thumbs import cycle) or in the pure `encoderArgs.ts`. Bounded, no other module touched.
- `src/main/convert.ts` (not in Owns) got one guard line (`assertGifEncoder()`) — the task's checkpoint 3 / manager decision requires implicit encoders to be routed or refused; refusing is the safest option (no new encoder, no allow-list change).
- Library embedding frames and benchmark photos keep PNG (consumers accept PNG; no JPEG cache name involved).
- `-pix_fmt rgb24` on the PNG pipe: 8-bit, small and fast; alpha is not needed for JPEG targets.

## Follow-ups
- planning/queue/3600os2d-UX-public-safe-gif-convert.md: Convert/Media tools still OFFER "GIF" in public-safe and then refuse it at run time; hide/mark it there (or route through sharp animated GIF after review).

## Not done / deviations
- `docs/HANDOFF.md` / CHECKLIST not touched (not a Phase D stage step).
- `test/j2kProbe.scratch.test.ts` (untracked, not mine) was present and left alone.
- planning/CODEX-TASK.md, CODEX-LOG.md, CODEX-REPORT.md were already dirty at session start (runner-managed) and are updated in the working tree but not committed.
