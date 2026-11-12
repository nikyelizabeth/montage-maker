# ARCH-codec-backends-packaging-and-wiring (3495u2b)
Agent: claude-opus
Result: partial (cp1, cp2, cp4, cp5 done; cp3 lossless temp done, segments moved to the follow-up; real public-safe binary blocked on the SVT-AV1 download)

Journey status: unchanged. Private profile output, defaults, cache paths and UI are identical (encoder golden green, explicit private-args test).

Touched modules: services (src/main/hardware.ts backend probe, encoderArgs.ts, render.ts lossless temp line), core (src/shared/codecBackends.ts `pickCpuEncoder`, exportFormats.ts `resolveBuildProfile` bake), build (electron.vite.config.ts define, scripts/dist.mjs, scripts/ffmpeg/dist-profile.mjs, scripts/ffmpeg/compliance-manifest.ts, package.json script), docs/legal/DISTRIBUTION-PROFILES.md.

## Commits
- 842056fa cp2 backend probe
- 8c379d40 cp3 public-safe lossless temp → FFV1
- 485b5d23 cp1 packaging per profile + bake
- cd3db2c8 cp5 compliance manifest
- (final) cp4 export harness per backend, QA fixes (asar scan, public-safe cache key), MAP, report

## What and why
- **cp2 Backend probe.** The format tests now also read the running FFmpeg's `-encoders` list (cached with them in hwcache `formats.encoders`, re-applied when the cache is reused). `ffmpegEncoders()` exposes it as `present` for `resolveBackend`. The CPU AV1 encoder is the first of `av1CpuOrder()` that the build really contains (`pickAv1CpuEncoder`), and the format-test fallback iterates the registry order instead of hard-coded names. Private behaviour unchanged: if the probe fails, `present` is null and the old order is used. Side fix: a reused cache now also sets libaom when the build has no SVT-AV1 (previously only a fresh test run did).
- **cp3 Public-profile intermediates.** In public-safe only, the lossless reference/temp file (render.ts, written as `.mkv`) uses `ffv1 -level 3` (`losslessTempArgs`). Real round trip on this PC: FFV1 MKV decodes pixel-exact (framemd5 equal to the source, 30 frames). **Segments not rerouted:** FFmpeg refuses FFV1 in `.mp4` ("Could not find tag for codec ffv1 in stream #0, codec not currently supported in container", verified with vendor FFmpeg; a test asserts it). The segment cache, `.part.mp4` files, concat chunks, lane files and `bg_*.mp4` (bgSegments.ts, outside this task's Owns) all use `.mp4`, so this needs a container change → follow-up 3495u2c.
- **cp1 Packaging per profile.** `MM_BUILD_PROFILE=public-safe` packaging (scripts/dist.mjs) now: refuses unless `vendor/ffmpeg-public-safe\ffmpeg.exe` + `ffprobe.exe` exist; audits them; packages with a generated electron-builder config (`buildConfigFor`, scripts/ffmpeg/dist-profile.mjs) that ships `vendor/ffmpeg-public-safe` as `resources/ffmpeg`, excludes the ffmpeg-static/ffprobe-static binaries (their JS stays: src/main/ffmpeg.ts imports them), drops their asarUnpack entries, records `mmBuildProfile`; then audits the shipped `resources/ffmpeg` again and refuses if a static binary leaked in. Bake: `electron.vite.config.ts` defines `__MM_BUILD_PROFILE__` for main and renderer; `resolveBuildProfile()` returns public-safe when baked or when the env says so (an env var cannot turn a public-safe bundle back into private). Verified in `out/main/index.js` after `npm run build`: `var bakedBuildProfile = () => "private";`.
- **cp4 Export harness per backend** (test/exportBackends.test.ts): 1 s encode per implemented, user-facing Windows backend in `vendor/ffmpeg -encoders`, using the app's own `formatEncodeArgs` (asserts the args route to that encoder) and FFprobe codec check; hardware kinds only after a 1-frame H.264 hardware test on this PC.
- **cp5 Compliance manifest.** `npm run compliance:manifest -- --profile <p> [--ffmpeg-dir <dir>] [--out <file>]` → `artifacts/compliance/manifest-<p>.json`: binaries (FFmpeg/FFprobe with sha256, version, buildconf; Electron ffmpeg.dll; 3 native exes; npm static FFmpeg in private only), each encoder with registry codec, licence class, patent status, distribution permission; npm licence check from scripts/sbom.mjs; evidence links. Exit 1 on any unapproved encoder/binary.

## Tests (real output)
- typecheck: clean (`tsc --noEmit`, no output).
- test/codecBackends.test.ts + encoderGolden: 20 pass / 0 fail.
- test/distProfile.test.ts + codecBackends: 24 pass / 0 fail.
- test/complianceManifest.test.ts: 4 pass / 0 fail.
- test/exportBackends.test.ts: tests 22, pass 19, fail 0, skipped 3. Skips: `h264_qsv hardware test failed on this PC`, `h264_amf hardware test failed on this PC` (no Intel/AMD encoder here), `libsvtav1 not in vendor/ffmpeg -encoders`. Passed real encodes: libx264, h264_nvenc, libx265, hevc_nvenc, libaom-av1, av1_nvenc, libvpx-vp9, prores_ks, aac, libopus, libmp3lame, flac, 6× PCM.
- compliance:manifest private: `PASS: every shipped binary and encoder is approved for this profile` (8 binaries, warning: Electron ffmpeg.dll pending review).
- compliance:manifest public-safe vs today's vendor/ffmpeg: exit 1, `FAIL: vendor/ffmpeg/ffmpeg.exe: 180 encoders not on the public-safe allow-list: a64multi, …, libx264, …` and `FAIL: … forbidden configure flags: --enable-gpl, --enable-libx264, --enable-libx265` (as required).
- npm run build: OK.
- Full npm test (first run, before QA fixes): tests 3547, pass 3542, fail 0, skipped 5.
- Full npm test (final, after QA fixes): tests 3550, pass 3545, fail 0, cancelled 0, skipped 5.
- Targeted after QA fixes: distProfile + codecBackends + complianceManifest + encoderGolden: 32 pass / 0 fail.
- docs:map regenerated.

## qa-engineer review (sonnet) and what I did
Verdict "fix blockers first"; no private-profile change found.
1. BLOCKER post-package check looked only at `app.asar.unpacked`; a static binary packed inside `app.asar` would pass. **Fixed:** dist.mjs now lists `app.asar` with `@electron/asar` `listPackage` and refuses on any `ffmpeg-static/ffmpeg(.exe)` or `ffprobe-static/bin/**/ffprobe(.exe)` entry (`leakedAsarBinaries`, unit-tested); if the archive cannot be read, it refuses (fail closed).
2. BLOCKER hardware cache key did not identify the build, so a public-safe build over a private user data folder could reuse the private encoder list/format results. **Fixed:** `hardwareCacheKey` adds the profile only for public-safe; the private key is byte-identical to before (test compares with the legacy hash), so private installs are not forced to re-test.
3. Recommendation: test null/empty/old-cache encoder lists. **Done** (`applyEncoderList` test).
4. Deferred (recorded): real public-safe `dist` run and install-over-private check need the public-safe binary → 3495u2c. `--upload` re-packaging reuses the same config file (accepted). `extraMetadata.mmBuildProfile` is informational only; nothing reads it.

## Blocked / not done
- Real public-safe FFmpeg binary (`npm run build:ffmpeg -- --profile public-safe`): MSYS2 exists, but the build needs the SVT-AV1 source, whose download returns HTTP 406 (planning/reports/FEATURE-av1-cpu-encoder-build.md). So `ffmpeg:audit` / packaging with a real public-safe binary is unverified. → 3495u2c cp3/cp4.
- Segments → FFV1 MKV in public-safe → 3495u2c cp1/cp2.
- No real packaging run (`dist.mjs` with public-safe) because there is no public-safe binary; the routing is covered by unit tests.

## Decisions (Codex decision = safest option)
- Segments stay as-is rather than a half-rerouted chain that would fail at mux time in public-safe.
- Electron's ffmpeg.dll is an approved binary with a "pending review" warning, not a failure: the app cannot run without it and its audit is the separate 3514 item.
- Baked profile wins over env: a public build can never be switched to private at runtime.
- electron.vite.config.ts was edited (one define, same pattern as `__MM_CHANNEL__`); it is build config, not listed literally in Owns — recorded as a deviation.

## Follow-up
planning/queue/3495u2c-ARCH-codec-public-safe-segments-and-binary.md (opus, medium).
