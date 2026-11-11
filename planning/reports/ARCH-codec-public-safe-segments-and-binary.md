# ARCH-codec-public-safe-segments-and-binary (3495u2c)

Agent: claude-opus
Result: partial (cp1, cp2, cp5 done; cp3 blocked on the SVT-AV1 source download; cp4 skipped because it needs cp3)
Follow-up: planning/queue/3495u2ca-ARCH-codec-public-safe-binary-and-estimates.md

## Journey status
Unchanged. Private profile: segment paths, x264 args, cache tags and the disk estimate are byte-identical (encoder/SDR/scene/background goldens green). Public-safe exists only as a build profile that hasn't been shipped.

## What and why
- **cp1 Segment container per profile** (`src/main/encoderArgs.ts`, `src/main/render.ts`, `src/main/bgSegments.ts`):
  - `segmentExt(profile)` returns `.mp4` for private and `.mov` for public-safe. Every file in the segment chain uses it: clip and join segments, the CPU retry file, background pieces and joined backgrounds (4 sites in bgSegments.ts), lane files (export and benchmark), and concat chunks of segment chains.
  - `.part` files now go through `partFile()`, which gives the same name for `.mp4`.
  - In public-safe, `segmentEncodeArgs(…, profile)` gives `ffv1 -level 3 -slices 4` with `yuv420p`, or `yuv420p10le` plus the HDR colour tags for HDR. This applies to every encoder kind.
  - `segmentCacheTag` returns `ffv1` (plus the HDR part) in public-safe.
  - `segmentEncoderFor` picks the CPU in public-safe.
- **Codex decision: MOV, not MKV** (the task suggested `.mkv`). I measured both on this PC:
  - **MKV:** its 1 ms timestamps made the lane overlaid on the scene's colour base duplicate 12 of 107 frames at 30 fps and 13 at 29.97 fps.
  - **MOV:** it is the MP4 muxer family, so it keeps the 1/90000 track timescale, and `-video_track_timescale` still applies. It was frame-exact, identical to the private MP4 chain.
  - The real-chain test is in `test/segmentContainer.test.ts`, and the decision is written up in DISTRIBUTION-PROFILES.md under "Internal intermediates".
- **cp2 Real public-safe montage:** `test/publicSafeMontage.test.ts` runs with `MM_BUILD_PROFILE=public-safe`.
  - `render.ts` can't be loaded by the test runner (see `test/bench/renderBench.test.ts`). The test therefore uses the same builders render.ts uses: `segmentPicture` and `segmentEncodeArgs` per clip, `joinGraph` for the dissolve, concat copy for the lane, then `sceneGraph` and `formatEncodeArgs`.
  - Two clips plus a dissolve give FFV1 `.mov` segments (probed: codec ffv1, format mov) and a 72-frame lane. The 1920x1080 output probes as **AV1** and as **VP9 .webm**, 72 frames each.
  - AV1 used libaom, picked by `pickAv1CpuEncoder` because today's vendor FFmpeg has no libsvtav1.
- **cp3: blocked.** `artifacts/ffmpeg/src` still has no SVT-AV1 tarball. The GitLab archive returns HTTP 406 (planning/reports/FEATURE-av1-cpu-encoder-build.md). Without it, `build:ffmpeg --profile public-safe` can't run, so `ffmpeg:audit` and `compliance:manifest` can't be run against a real public-safe binary. **needs owner** only if the verified-mirror route in the follow-up also fails (manual download).
- **cp4: skipped**, because it depends on cp3.
- **QA (qa-engineer, sonnet). Verdict "fix blockers first", one blocker:**
  - **Blocker, fixed.** `estimateBytes`, the export's disk preflight, sized segments at x264's 0.12 bits/pixel. FFV1 is about 50x larger, so a public-safe export could start and then fill the disk.
    - The fix is `segmentBitsPerPixel(hdr, profile)`: 8 bits/pixel in public-safe (10 for HDR), and 0.12 in private, so private is unchanged.
    - The test measures real grainy FFV1 at under 8 bits/pixel and more than 10x the x264 figure.
  - **Accepted and added:**
    - a 23.976 fps case, with the lane restamped exactly as `sceneGraph` does at fractional rates;
    - a check that the HDR tags survive in `.mov` (ffv1, yuv420p10le, bt2020nc, smpte2084, bt2020).
  - **Deferred to the follow-up, cp1:** the UI estimator's priors (`SEGMENT_BYTES_PER_MPF`) and the learned `segbytes|<encoder>` key. Both are in `src/shared/estimate.ts` and `src/main/estimate.ts`, outside this task's Owns.
  - **No change needed:**
    - A stale private `.mp4` can't be reused in public-safe, because both the extension and the cache tag differ.
    - Crash leftovers named `.part.mov` are removed by `removeRenderParts` and `pruneRenderCache`, which match on `.part`.

## Commits
- 47aa8712: cp1 segment container per profile (FFV1 `.mov`)
- 0a4fd03d: cp2 real public-safe montage
- (this commit): cp5 QA fix (disk estimate), extra tests, MAP, docs, report

## Tests (real output)
- `npm run typecheck`: clean.
- Full `npm test`, run before the QA fix: `tests 3570 / pass 3565 / fail 0 / cancelled 0 / skipped 5`.
- After the QA fix, targeted run of segmentContainer, publicSafeMontage, codecBackends, encoderGolden, bgSegments, sceneGolden, sdrGolden, hdrEncode, hdrExport and renderPlanScenes: `tests 55 / pass 55 / fail 0`.
- `npm run build`: OK.
- `npm run docs:map`: regenerated. The check was stale before regeneration.

## Not done (in the follow-up)
- Estimator priors and the learned segbytes key for FFV1 (cp1 of the follow-up).
- Real public-safe FFmpeg binary, audit and compliance manifest PASS (needs the SVT-AV1 source).
- Real public-safe package check.
- Manual checks for later: a 2-minute 1080p public-safe export (peak cache size, no duplicated frames) and cache pruning after a public-safe export.

## Deviations
- `.mov` instead of `.mkv`, measured as described above.
- cp2 uses the builders render.ts uses, not render.ts itself, because the runner can't load render.ts.
- The `estimateBytes` change in render.ts goes slightly beyond "segment container/extension + encoder selection". It is the segment-size estimate for the same container change, and it was needed to fix a data-safety blocker.
