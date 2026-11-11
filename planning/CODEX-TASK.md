## STATE (updated 2026-11-10T17:30 by claude-opus)
Last commit: (this commit) cp1 packaging per profile (real public-safe binary blocked: SVT-AV1 download 406)
Done: cp2 (842056fa), cp3 partial (8c379d40, lossless temp only), cp1 (routing + bake; real binary blocked)
Next action: cp5 compliance manifest (npm run compliance:manifest), then cp4 export harness per backend
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: ARCH-codec-backends-packaging-and-wiring
Release: 1.6.11
Lane: A
Size: large
Depends: ARCH-codec-backends-and-build-profiles (cp1 3cb72829 + docs commit), FEATURE-av1-cpu-encoder-build (3495ua, for a real SVT-AV1 binary)
Owns: src/shared/codecBackends.ts, src/shared/exportFormats.ts, src/main/encoderArgs.ts, src/main/render.ts (intermediate encoder selection only), src/main/hardware.ts (backend probe only), scripts/ffmpeg/, scripts/dist.mjs (profile packaging only), package.json build config, tests, docs/legal/DISTRIBUTION-PROFILES.md, docs/CODEC-LICENSING.md, planning/reports
Must-not-touch: project/preset format (G4), export defaults in the private profile, release-auto.ps1, UI layout beyond option lists, repo visibility / publishing

# Goal
Finish the remaining parts of ARCH-codec-backends-and-build-profiles (original text: planning/roadmap/tasks/ARCH-codec-backends-and-build-profiles-original.md if saved; otherwise the parent report planning/reports/ARCH-codec-backends-and-build-profiles.md). The registry, resolver, per-OS table, build profile flags, `npm run ffmpeg:audit` and the dist.mjs public-safe gate exist; read docs/legal/DISTRIBUTION-PROFILES.md first.

# Manager decisions already made (by claude-opus, parent task)
- Profile names stay `private` (= the task's "internal") and `public-safe` (= "public"), reusing MM_BUILD_PROFILE and exportCodecs().hevcEncode; no rename.
- Public-safe allow-list = royalty-free + owner-approved only (AV1 SVT/aom, VP9/VP8, Opus, Vorbis, FLAC, PCM, FFV1, PNG, raw/null/subtitle utilities; Linux also h264_nvenc/h264_vaapi/av1_vaapi per owner 16:21). Changes only by owner decision after legal review; registry and scripts/ffmpeg/profiles.json must stay equal (test enforces).
- Runtime offering is NOT changed by the profile in code: a public binary simply lacks the encoders, so the existing per-format test encodes hide them. Keep it that way unless a public-safe binary exists and shows a gap.
- Patent/licence columns are engineering status only; no legal conclusions.

## Checkpoints
1. Packaging per profile: when MM_BUILD_PROFILE=public-safe, ship `vendor/ffmpeg-public-safe` instead of `vendor/ffmpeg` (electron-builder config override or staging step in dist.mjs) and refuse while `ffmpeg-static`/`ffprobe-static` would be bundled (coordinate with 3514eb). Bake the profile into the packaged app (build-info or define) so `resolveBuildProfile()` works without an env var. Done when a unit test covers the dist profile routing and `npm run ffmpeg:audit -- --profile public-safe vendor/ffmpeg-public-safe` is the gate (real public-safe binary: build it with `npm run build:ffmpeg -- --profile public-safe` if MSYS2 + sources are present; else record as blocked on toolchain).
2. Backend probe: hardware.ts records the encoder list of the running FFmpeg (`-encoders`, cached with the format tests) and exposes it as `present` for `resolveBackend`; the AV1 CPU fallback uses `av1CpuOrder()` instead of hard-coded names. Done when a test with a fake encoder list picks libaom when libsvtav1 is absent, and the format-test behaviour is unchanged in the private profile.
3. Public-profile intermediates: in public-safe only, route the lossless temp file (render.ts `libx264 -qp 0`) and montage segments to FFV1 (MKV) per INTERNAL_ENCODER_USES; private output byte-for-byte unchanged (encoder golden test green). Done when a test asserts the public-safe args use ffv1 and the private golden is unchanged, plus one real FFV1 encode/decode round trip on this PC.
4. Export harness per backend present on this PC: a test that encodes 1 s per implemented backend whose encoder is in `vendor/ffmpeg -encoders` (CPU always, NVENC/QSV/AMF only if their H.264 hardware test passes) and checks ffprobe codec names. Done when it passes here with skips named.
5. Per-build compliance manifest (mandatory before first public release): `npm run compliance:manifest -- --profile <p>` writes a JSON listing shipped binaries (ffmpeg/ffprobe, Electron ffmpeg.dll, native exes), buildconf, encoders, licences, patent status, distribution permission, evidence links (feed from scripts/sbom.mjs). Fails on an encoder/binary not in the approved allow-list. Done when it runs for private (pass) and for public-safe against today's vendor binary (fail with the list).
6. Full npm test + build, MAP, report, commit. qa-engineer (sonnet) review at the end (packaging/legal-sensitive).
