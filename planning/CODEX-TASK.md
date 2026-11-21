## STATE (updated 2026-11-21 by Claude)
Last commit: (this commit) SEC-scratch-intermediates-composites-mmenc-shared-key cp1
Done: cp1 (patch mmencproto.c shared-key read mode via env MM_MMENC_SHARED_KEYFD/PATHS, HKDF in C, allowed set, EACCES, zero at exit; src/main/mmencShared.ts probe + env helper; test/mmencShared.test.ts 2 pass 1 skipped)
Next action: manager rebuilds FFmpeg with the patch (npm run build:ffmpeg); then cp2 (seal composites under a per-run key via runFfmpegSealedSeekable key callback, sealed concat list, join with runWithSharedKey; 6 codec/container frame-equality test) and cp3-4. The patch is uncompiled: first compile may need fixes.
Failing: none (shared probe skipped: binary not rebuilt)
Files in progress (uncommitted): none

# Task
Status: ready
Model: sonnet
Id: SEC-scratch-intermediates-composites-mmenc-shared-key
Release: 1.6.11
Lane: A
Size: large
Depends: SEC-scratch-intermediates-composites-webp
Owns: scripts/ffmpeg/patches/mmencproto.c, scripts/ffmpeg, src/main/render.ts, src/main/segmentContainer.ts, src/main/scratch.ts, src/main/mmencOutput.ts, src/main/animatedWebp.ts, src/main/protectedPaths.ts, tests, docs/SECURITY.md, docs/CODEC-LICENSING.md
Must-not-touch: MMENC2 format, key handling rules for existing single-file callers
Design: planning/reports/SEC-scratch-intermediates-composites-webp.md

## Manager decisions (made)
- Route (a): opt-in shared per-run key mode in the mmenc protocol so the concat demuxer opens `mmenc:` entries; (b) and TS-pipe rejected (measured).
- Existing `-mmenc_keyfd` behaviour unchanged. Capability probe gates use; unpatched builds keep the restricted-folder fallback as one unit.
- The FFmpeg rebuild is done by the manager; this task writes the patch and tests and stops with `waiting` if the rebuilt binary is absent.

## Checkpoints
1. Patch mmencproto.c (shared-key option, allowed-path set, zero on close). Done when: patch + build-script/manifest updated, notices updated.
2. Wire composites: sealed composite per scene, sealed concat list, join to sealed output. Done when: frame-equality test for 6 codec/container pairs, unlisted-path refusal test, marker scan shows no plain composite.
3. Animated WebP: sharp from `protectedBuffer`, raw frames on stdin to a sealed write, mmenc lease in `localArgs`. Done when: marker scan test.
4. Full `npm test` + `npm run build`; one protected multi-scene in-app export.
