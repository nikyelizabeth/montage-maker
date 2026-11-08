Task: F7-still-gif · Result: done

Changes:
- `src/shared/stillGif.ts` (new): `kindFromFrames`, `usableDuration`, `gifDuration`, `stillImageInput`.
- `src/main/ffmpeg.ts`: `ProbeInfo.frames` (GIFs only: `nb_frames` or `-count_packets`); GIF duration never 0/missing when frames > 1 (frames/10 s fallback).
- `src/main/scan.ts`: a 1-frame GIF becomes kind `image` (read with sharp, `frames: 1`); `scanPaths` uses `meta.kind`; cached GIF entries without `frames` are re-probed.
- `src/main/metaCache.ts`: `frames?` field.
- `src/main/render.ts`, `src/main/bgSegments.ts`: still images go through `stillImageInput` (a `.gif` needs `-f image2 -c:v gif`; plain `-framerate -i x.gif` fails "Option not found").
- `src/main/render.ts` cache write and `src/main/overlays.ts`: same classification; the overlay probe no longer throws on a 0 duration.
- `test/stillGif.test.ts` (new), `docs/HANDOFF.md`, `docs/CHECKLIST.md`.

Root cause found: ffprobe reports no duration and no frame count for GIFs. A one-frame or zero-delay GIF ended up as kind `gif` with a null or tiny duration. A one-frame GIF as a photo would also have failed in export without the input fix above.

Commits: faaef7e Media: still (1-frame) GIFs work like images

Checks: `npm run typecheck` clean. `test/stillGif.test.ts` 4/4. Full `npm test`: 1245 tests, 1244 pass, 0 fail (1 skipped). `npm run build` ok.

Agent findings: none consulted.

Deviations / open questions:
- Test media is in `planning/spikes/tm/gif/` (still.gif, animated.gif, zero-delay.gif), made by `planning/app/checks/f7-make-gifs.mjs`.
- APNG/WebP: already `image` by extension (sharp, first frame), so no change.
- Browser download and Library import both go through `scanPaths`, so they follow the new kind. I did not run them through the UI (they need native dialogs or a network page).
- Zero-delay GIFs get a 10 fps length (2 frames = 0.2 s). The ffmpeg export of such a GIF warns about non-monotonic dts in a null-output test; I did not export one in the app.

In-app checks (fresh data, isolated):
- Scan kinds: still = image, animated = gif 2 s, zero-delay = gif 0.2 s. Pass. `planning/app/shots/f7-01-scan.png`
- Drop still + animated into a project; both appear in Media (PHOTO 3.0 s, GIF 2.0 s) and on the timeline. Pass. `planning/app/shots/f7-02-media.png`
- Preview shows the still GIF. Pass. `planning/app/shots/f7-05-preview.png`
- Export (5 s, 150 frames): still part holds its frame, animated part moves (timer 0.000 vs 1.000). Pass. `planning/app/shots/f7-04-still.png`, `f7-04-animated.png`

Manual checks needed:
- Download a real still GIF in the in-app browser and see it in the Library as a photo.
- Add a still GIF from the Library tab, and an animated GIF with an unusual frame delay.
