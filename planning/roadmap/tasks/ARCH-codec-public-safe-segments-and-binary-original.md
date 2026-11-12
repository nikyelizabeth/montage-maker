# Original task text (saved before splitting; 2026-11-10, claude-opus)
Queue file: planning/queue/3495u2c-ARCH-codec-public-safe-segments-and-binary.md

Status: ready
Model: opus
Agents: claude-opus
Id: ARCH-codec-public-safe-segments-and-binary
Release: 1.6.11
Lane: A
Size: medium
Depends: ARCH-codec-backends-packaging-and-wiring (done), FEATURE-av1-cpu-encoder-build (SVT-AV1 source download, for checkpoint 3 only)
Owns: src/main/encoderArgs.ts, src/main/render.ts (segment container/extension + encoder selection only), src/main/bgSegments.ts (segment container only), scripts/ffmpeg/, scripts/dist.mjs (profile packaging only), tests, docs/legal/DISTRIBUTION-PROFILES.md, docs/CODEC-LICENSING.md, planning/reports
Must-not-touch: project/preset format (G4), export defaults and any output/cache path in the private profile, release-auto.ps1, UI, repo visibility / publishing

# Goal
Finish what ARCH-codec-backends-packaging-and-wiring (3495u2b) could not: route montage segments to FFV1 in public-safe, and verify packaging with a real public-safe FFmpeg binary.

## Checkpoints
1. Segment container per profile: a single helper (e.g. `segmentExt(profile)` = `.mp4` private, `.mkv` public-safe) used by every segment/background/concat/lane path in render.ts and bgSegments.ts; public-safe `segmentEncodeArgs` -> `ffv1 -level 3 -slices 4` (+ yuv420p10le and HDR tags for HDR); `segmentCacheTag` gets an `ffv1` tag in public-safe so caches never mix. Done when a test asserts private paths/args are byte-identical (golden green) and public-safe uses .mkv + ffv1 everywhere.
2. Real public-safe montage on this PC: with MM_BUILD_PROFILE=public-safe and today's vendor FFmpeg, render a 2-clip test montage to AV1/WebM through the real render path and check segments are FFV1 MKV and the output probes as the chosen codec.
3. Real public-safe binary: once artifacts/ffmpeg/src has SVT-AV1, `npm run build:ffmpeg -- --profile public-safe`, then `npm run ffmpeg:audit -- --profile public-safe vendor/ffmpeg-public-safe` and `npm run compliance:manifest -- --profile public-safe` must PASS; otherwise record `blocked` naming the missing download and continue with 4.
4. Package check (only if 3 passed): MM_BUILD_PROFILE=public-safe packaging through scripts/dist.mjs with `dev` identity, no upload; confirm resources/ffmpeg passes the audit and no ffmpeg-static binary is inside. Never publish.
5. Full npm test + build, MAP, report, commit; qa-engineer (sonnet) review.
