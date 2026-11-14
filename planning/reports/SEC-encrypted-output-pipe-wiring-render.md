# SEC-encrypted-output-pipe-wiring-render
Agent: Claude
Result: done

## What and why
Exports into a protected Library folder now write the finished file, versions and parts sealed (MMENC2, fragmented MP4 / streaming containers) as FFmpeg produces them, so no plain output exists in the area staging. Conversion, split and export adoption are proven in the real app.

## Touched modules
- `src/main/sealedOutput.ts`: new `sealedRouting(target, outDir, work, plain)` (files next to the output go through `runSealedTo`, scratch stays on the plain runner; long filter graphs go in a script file; `read` opens a sealed file through the loopback stream).
- `src/main/render.ts`: `BatchHooks.sealed`; `renderBatch` routes every write next to the output through `ff` (final compose, direct encode, picture-stream mux, overlay/cut pass, copy-mux, parts, versions); `validate()` probes and counts frames through `readFile`; the chapter pass reads the sealed file via `readable` and seals its result; shared multi-output compose is refused when sealed (versions made one after another); seek-only formats keep restricted staging with an `onWarning` note; JPEG 2000 master not sealed.
- `src/main/jobs.ts`: `sealed: sealedFor(job)` in the `renderBatch` hooks.
- `docs/SECURITY.md`: limits section "Sealed outputs into a protected Library folder".
- Tests/checks: `test/sealedRouting.test.ts`, `planning/app/checks/sec-sealed-adoption-split.mjs`. `docs/MAP.md` regenerated.

## Evidence
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/sealedOutput.test.ts test/sealedWiring.test.ts test/sealedRouting.test.ts`: tests 22, pass 22, fail 0.
- In-app (`planning/hw.ps1 check planning/app/checks/sec-sealed-adoption-split.mjs`, after `npm run build`): `22/22 passed`. It covers a video convert (MOV) and a picture convert, a precise 2-part split and a small export into a protected folder. A 5 ms poller of the area staging saw sealed files only (convert/split 2 files, export 1) and never a plain one. All adopted items (video, image, 2 split pieces, export) play through the media protocol. Locking during a running split left staging empty and no half-listed item (job paused with the lock message).
- The first export run (before the rebuild) caught plain `.part.mp4`/`.mp4` in staging: the check detected the old build. After `npm run build` it passed. The app harness runs the built bundle, so source changes need a build first.
- Full `npm test`: tests 4706, pass 4700, fail 0, skipped 6.

## Not done / limits
- Export lock/cancel is unit-tested at the routing layer (`sealedRouting`); render.ts itself imports Electron and cannot be loaded in unit tests. Only the split lock run is proven in the app.
- Resume after a lock re-makes the output; a previously sealed output left in staging is not probed on resume (staging is removed by the lock anyway).
- AVI/GIF/WAV conversions into a protected folder still use restricted staging until 3600s3h/3600s3c.

Manager: delete: none.
