## STATE (updated 2026-11-10 by Claude)
Last commit: 8d2cc195 UX-export-normal-and-advanced (no commit yet for this task)
Done: cp1 licence docs (FFMPEG-COMPLIANCE, CODEC-LICENSING, DEPENDENCIES); cp3 encoder selection (av1CpuArgs in encoderArgs.ts, codecEncoders av1 = x264+nvenc, hardware.ts libaom fallback, FORMAT_TESTS_VERSION 2); cp4 availability/label/estimate; cp5 test/av1Cpu.test.ts (4 pass, real encode skipped until the build has libsvtav1); typecheck OK
Next action: follow-up queue/3495ua-FEATURE-av1-cpu-encoder-build.md (get the ffmpeg + SVT-AV1 tarballs, build, ffmpeg:source, copy to vendor/ffmpeg, rerun av1Cpu test, full npm test)
Failing: build:ffmpeg: "FFmpeg tarball missing" (ffmpeg.org fetch failed)
Files in progress (uncommitted): none after the commit

# Task
Status: done
Model: sonnet
Id: FEATURE-av1-cpu-encoder
Release: next private build (OWNER DECISION 2026-11-10 16:03)
Requested: 2026-11-10 16:05
Lane: A
Size: medium
Depends: none
Owns: scripts/ffmpeg/ (add SVT-AV1 to the self-build), scripts/ffmpeg/versions.json, src/main/encoderArgs.ts (av1 CPU path), src/shared/exportFormats.ts (AV1 availability text only), docs/legal/FFMPEG-COMPLIANCE.md + docs/CODEC-LICENSING.md + docs/DEPENDENCIES.md (SVT-AV1 entry), tests, planning/reports
Must-not-touch: other codecs' settings, HEVC (hidden by 3481a00b), packaging identity

# Goal (owner's words)
"AV1 should have a CPU option as well." Today AV1 export uses only av1_nvenc (NVIDIA RTX 40+), so most PCs can't export AV1 at all.

## Checkpoints
1. Licence check first: SVT-AV1 (BSD-3-Clause-Clear + AOMedia Patent License 1.0) and libaom (BSD-2 + AOM patent licence) â€” record in DEPENDENCIES/CODEC-LICENSING/FFMPEG-COMPLIANCE; both GPL-compatible for our GPL FFmpeg build. No purchase, no new GPL beyond FFmpeg.
2. Add SVT-AV1 (pinned version + sha256 in versions.json) to scripts/ffmpeg/msys2-build.sh with `--enable-libsvtav1`; rebuild with `npm run build:ffmpeg` (MSYS2 present at C:\msys64), then `npm run ffmpeg:source` so the corresponding-source archive includes it; copy to vendor/ffmpeg the usual way. Verify `ffmpeg -encoders` lists libsvtav1 and the montage-mirage version string.
3. Encoder selection for AV1: av1_nvenc when available (unchanged) â†’ else **libsvtav1** (preset ~8 for "fast", ~6 for "quality"; CRF mapped from the app's quality levels; 10-bit when the source is HDR) â†’ else libaom-av1 (cpu-used 6, row-mt) as last fallback. Never fail the export just because there is no NVIDIA GPU.
4. AV1 shows as available on every PC; the export dialog estimate reflects CPU speed (it is slower than H.264).
5. Tests: encoder selection order (GPU / no GPU / no svt), argument mapping per quality, a short real encode with libsvtav1 that produces a valid AV1 MP4/WebM (ffprobe check). typecheck, full npm test, native tests unaffected. Copy the new vendor/ffmpeg binaries for lane B's next build too (note in report: lane B worktree vendor/ffmpeg + artifacts/ffmpeg must be refreshed by the manager).
