Task: WX-webp-export-fix · Result: partial

Changes:
- src/shared/stillGif.ts: `DECODE_EXTS` (now includes `.webp`) and pure `needsImagePipeFor(ext, orientation)`.
- src/main/images.ts: `needsImagePipe` uses it; new `pipeStill()` (sharp decode, JPEG pipe, PNG pipe when a WebP has alpha; animated WebP gives first frame).
- src/main/render.ts: clip stills and background pieces use `pipeStill` (previously hard-coded mjpeg).
- test/webp.test.ts: routing, lossy/lossless/alpha decode and ffmpeg accepts the piped result, animated frame count/delays, unreadable file rejected.
- planning/queue/0430-99b-prep-1.6.1.md: release-notes line.

Commits: ec9f9f3 "Media: WebP (still, alpha) works in export" (message differs from the task's: the task title promised animated, which is not done).

Checks: typecheck clean. test/webp.test.ts 6/6. Full `npm test` ran once: 1350 tests, 1349 pass, 0 fail. `npm run build` OK. Full test was run once, not twice.

Deviations / open questions:
- NOT done: animated WebP playing in Preview/export (treated as first-frame still). It needs a new item kind/frame source across Preview, render, proxies, Library probe; recommend a separate task and a senior-engineer design (e.g. convert to a cached GIF/frame sequence via sharp, never plaintext for protected media).
- NOT done: reproduction on the CPU x264 / GPU encoders with real FFmpeg failure text (no failing WebP kind was produced here; the encoder is very likely not the cause: the failure is in the input read).
- Overlays, thumbnails, proxies, Convert and customThumb already read stills via `openImage` (sharp), so WebP was already fine there; Preview was not changed. Not audited: Split/Trim and Storyboard capture paths.
- Item 4 (.jxl/.tif/.bmp/.ico/.svg review) not done. Pre-export check: `checkInputs` already lists unreadable images (sharp metadata) as corrupt by name; no new check was added.
- HANDOFF/CHECKLIST not updated, since the task is partial.

In-app checks: none (not run).

Manual checks needed: export a project with a lossy, a lossless and a transparent WebP on CPU x264 (ideally on the other PC) and compare with Preview.
