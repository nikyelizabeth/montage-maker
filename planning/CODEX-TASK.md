## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) cp1 pictureKey
Done: cp1
Next action: cp2/cp3 parity test (test/renderPictureStream.test.ts, real ffmpeg) for the render.ts picture-stream path, then commit render.ts.
Failing: none
Files in progress (uncommitted): src/main/render.ts (picture-stream path: pictureOn, viaPicture, single + multi-scene, eviction order)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: PERF-export-picture-stream-cache-remux
Release: 1.6.11
Lane: A
Size: medium
Depends: ARCH-render-graph-and-planner (3514n, done: design + ADR-004)
Owns: src/main/render.ts (final-encode stage of renderBatch, composeArgs, new pictureKey), src/shared/estimate.ts (strategy + reason fields only), test/renderPicture*.test.ts (new), planning/app/checks/render-proto/ (re-measure), planning/reports
Must-not-touch: segment/scene/join cache keys (existing caches must stay valid), export defaults, project format, encoder args, preview/export parity tests (must pass unchanged), protected-media/private render folder rules

# Goal
ADR-004 decision 1 (measured: audio-only edit 54 ms remux vs 3.8 s full re-render, 16 panels 1080p 20 s, video and audio bit-exact).
Add a level-4 **picture stream** node: the final video stream encoded picture-only and cached under `picture_<pictureKey>`;
the deliverable is a stream-copy mux of that picture with the rendered mix. An audio-only edit (or a same-family container
change mp4/mov/m4v) then remuxes instead of re-composing and re-encoding. Design: planning/design/RENDER-ARCHITECTURE.md Â§2, Â§3, Â§5.

# Checkpoints
1. `pictureKey` (pure, exported for tests): scene keys (or the single scene's key fields) + overlays + cut + split + format + encoder tag
   + quality + HDR meta + `PICTURE_VERSION`. Done when: test/renderPictureKey.test.ts shows the key changes for picture, quality,
   encoder, overlay and range changes and does NOT change for an audio-only or same-family container change.
2. Single-scene and multi-scene-with-overlays/cut paths write the picture stream (`.part` â†’ validate frames â†’ rename) into `dirs.cache`
   (private folder for protected jobs, never the shared cache), then mux audio with `-c copy`. Equal-part (split) exports keep today's path.
   Done when: a decoded-frame MD5 test (small 2-scene fixture, ffmpeg from vendor) shows the new file's video and audio equal today's path,
   and the existing render/parity tests pass unchanged.
3. Remux on hit: when the picture stream exists and only the mix/container changed, skip compose. Fallback to the full path on any
   missing/invalid picture file. Done when: a test renders, changes only the audio, renders again, asserts compose did not run
   (onTiming / stats) and the frames match.
4. Planner reason: `ExportEstimate` gains per-batch `strategy` ('copy' | 'remux' | 'full') + one plain `reason` sentence (prototype wording
   in planning/app/checks/render-proto/planner.mjs); the picture stream is added to `batchSpace` as role `cache`. Done when: estimate test
   covers the three strategies; if the Export window does not show the reason yet, write a UI follow-up (with its UIREVIEW file) instead
   of changing UI here.
5. Re-measure with graph-bench (real project fixture copied to %TEMP%, never the shared fixture) and report before/after;
   full `npm test` + `npm run build` before the last commit; MAP regenerated.

# Manager decisions (already made in 3514n)
- New key family only; existing keys unchanged; `PICTURE_VERSION = 1`.
- Safest option everywhere: any doubt (missing file, signature mismatch, protected job without private dir) â‡’ today's full path.
- Picture streams are evicted before segments under the existing 8 GB cap.
- No lossless master (rejected in ADR-004).
