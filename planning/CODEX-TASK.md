## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (build.mjs tar fix)
Done: cp1 partial (ffmpeg tarball + extract work; SVT-AV1 download blocked by GitLab 406)
Next action: manually save SVT-AV1-v1.8.0.tar.gz into artifacts/ffmpeg/src, fill sha256, re-run npm run build:ffmpeg, then cp2-5.
Failing: build:ffmpeg - missing archive for svt-av1 (HTTP 406 from gitlab.com)
Files in progress (uncommitted): none

# Task
Status: blocked
Model: sonnet
Id: FEATURE-av1-cpu-encoder-build
Release: next private build (OWNER DECISION 2026-11-10 16:03)
Lane: A
Size: small
Depends: FEATURE-av1-cpu-encoder (code, tests and docs committed)
Owns: scripts/ffmpeg/, vendor/ffmpeg (gitignored), artifacts/ffmpeg (gitignored), docs/legal/FFMPEG-COMPLIANCE.md, planning/reports
Must-not-touch: other codecs' settings, HEVC, packaging identity, src/ (code is done)

# Goal
Finish checkpoint 2 of FEATURE-av1-cpu-encoder: build FFmpeg 6.1.1 with SVT-AV1 so `libsvtav1` is really in vendor/ffmpeg.

# Manager decisions already made
- Code side is committed: `av1CpuArgs` (libsvtav1 preset 8/6, CRF 27/32/37, 10-bit HDR, libaom last fallback), `codecEncoders('av1') = ['x264','nvenc']`, format-test cache version 2.
- `scripts/ffmpeg/versions.json` pins SVT-AV1 1.8.0 (sha256 still null), `msys2-build.sh` has `build_svt_av1`, `--enable-libsvtav1` is in configureFlags. build.mjs now sends a User-Agent header.
- The first attempt failed ONLY at download time in the agent session: `ffmpeg.org/releases/ffmpeg-6.1.1.tar.xz` "fetch failed" and `gitlab.com/.../SVT-AV1-v1.8.0.tar.gz` HTTP 406 (even with a User-Agent). Nothing was built.

## Checkpoints
1. Get the two tarballs into `artifacts/ffmpeg/src/` (the manager or a session with network: `ffmpeg-6.1.1.tar.xz` sha256 8684f4b0...f968, and `SVT-AV1-v1.8.0.tar.gz`; if GitLab keeps refusing, use the GitLab API archive URL or a browser download and keep the file name). Fill the svt-av1 `sha256` in versions.json from the download. Done when `npm run build:ffmpeg` reports 12/12 downloads.
2. `npm run build:ffmpeg` (MSYS2 at C:\msys64) completes; `artifacts/ffmpeg/encoders.txt` lists `libsvtav1` and `ffmpeg -version` contains `montage-mirage`. If SVT-AV1 1.8.0 fails to configure under NASM 3.x, fix msys2-build.sh (e.g. `-DENABLE_NASM=ON`/yasm) without changing other libraries.
3. `npm run ffmpeg:source` so the corresponding-source archive includes SVT-AV1; copy artifacts/ffmpeg/bin/* to vendor/ffmpeg; refresh lane B's vendor/ffmpeg + artifacts/ffmpeg (manager).
4. `node --import ./test/ts-hooks.mjs --test test/av1Cpu.test.ts` shows the real-encode test PASSING (not skipped); also check `-forced-idr 1` is accepted by libsvtav1 (forcedIdrArgs adds it for equal-part exports) and, if not, remove libsvtav1 from that regex in src/main/encoderArgs.ts.
5. Full `npm test`, `npm run typecheck`, report, commit.
