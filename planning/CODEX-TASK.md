## STATE (updated 2026-11-10 by claude-opus)
Last commit: (this commit) cp5 QA fix + report (cp1 47aa8712, cp2 0a4fd03d)
Done: 1, 2, 5; 3 blocked (SVT-AV1 source HTTP 406), 4 skipped (needs 3)
Next action: none in this task; remainder in planning/queue/3495u2ca-ARCH-codec-public-safe-binary-and-estimates.md
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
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
Finish what ARCH-codec-backends-packaging-and-wiring (3495u2b) could not: route montage segments to FFV1 in public-safe, and verify packaging with a real public-safe FFmpeg binary. Read docs/legal/DISTRIBUTION-PROFILES.md ("Enforcement", "Internal intermediates") and planning/reports/ARCH-codec-backends-packaging-and-wiring.md first.

# Manager decisions already made (claude-opus, 3495u2b)
- Profile names stay `private` / `public-safe`; the profile is baked into the bundle (`__MM_BUILD_PROFILE__`) and a public-safe bundle cannot be switched back to private by env var.
- Public-safe packaging uses a generated electron-builder config (scripts/ffmpeg/dist-profile.mjs): ships vendor/ffmpeg-public-safe, excludes the ffmpeg-static/ffprobe-static binaries but keeps their JS (src/main/ffmpeg.ts imports them for the dev fallback). Audit runs before and after packaging.
- Lossless temp file (benchmark reference, .mkv) uses `ffv1 -level 3` in public-safe (`losslessTempArgs`); private args unchanged (golden + explicit test).
- Segments were NOT rerouted: FFmpeg cannot mux FFV1 into .mp4 (verified, test asserts it). The whole chain (segment cache `${key}.mp4`, `.part.mp4`, concat chunks, lane files, `bg_${key}.mp4`) is .mp4.
- Electron's ffmpeg.dll is an approved binary with a "pending review" warning in the compliance manifest (decoders only); its audit is a separate 3514 item.
- Private profile: no output, path or cache change of any kind.

## Checkpoints
1. Segment container per profile: a single helper (e.g. `segmentExt(profile)` = `.mp4` private, `.mkv` public-safe) used by every segment/background/concat/lane path in render.ts and bgSegments.ts; public-safe `segmentEncodeArgs` â†’ `ffv1 -level 3 -slices 4` (+ yuv420p10le and HDR tags for HDR); `segmentCacheTag` gets an `ffv1` tag in public-safe so caches never mix. Done when a test asserts private paths/args are byte-identical (golden green) and public-safe uses .mkv + ffv1 everywhere (grep-style test over the `.mp4` literals in those files).
2. Real public-safe montage on this PC: with MM_BUILD_PROFILE=public-safe and today's vendor FFmpeg, render a 2-clip test montage to AV1/WebM through the real render path (existing render test harness) and check segments are FFV1 MKV and the output probes as the chosen codec. Done when that test passes (skips named if no fixture).
3. Real public-safe binary: once artifacts/ffmpeg/src has SVT-AV1 (FEATURE-av1-cpu-encoder-build), `npm run build:ffmpeg -- --profile public-safe`, then `npm run ffmpeg:audit -- --profile public-safe vendor/ffmpeg-public-safe` and `npm run compliance:manifest -- --profile public-safe` must PASS. Done when both pass; otherwise record `blocked` naming the missing download and continue with 4.
4. Package check (only if 3 passed): `MM_BUILD_PROFILE=public-safe` packaging through scripts/dist.mjs with `dev` identity, no upload; confirm resources/ffmpeg passes the audit and no ffmpeg-static binary is inside. Never publish.
5. Full npm test + build, MAP, report, commit; qa-engineer (sonnet) review (packaging/legal-sensitive).
