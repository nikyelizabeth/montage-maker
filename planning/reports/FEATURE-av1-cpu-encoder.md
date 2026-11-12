# FEATURE-av1-cpu-encoder
Agent: Claude
Result: partial (code, tests, docs done; FFmpeg rebuild with SVT-AV1 blocked by downloads; follow-up 3495ua-FEATURE-av1-cpu-encoder-build.md)

## Done
- cp1 licences recorded: docs/DEPENDENCIES.md (refresh log), docs/CODEC-LICENSING.md (AV1 row, build list), docs/legal/FFMPEG-COMPLIANCE.md (encoder table, enable list). SVT-AV1 1.8.0 BSD-3-Clause-Clear + AOMedia Patent License 1.0; libaom BSD-2-Clause + AOM patent licence; both GPL-compatible; no purchase.
- cp3 selection: `src/main/encoderArgs.ts` `av1CpuArgs` (libsvtav1 preset 8 for veryfast / 6 otherwise, CRF high 27 / standard 32 / small 37 in `AV1_SVT_CRF`, 10-bit + colour tags for HDR HLG, libaom-av1 cpu-used 6 row-mt as last fallback via `setAv1CpuEncoder`). av1_nvenc unchanged when NVENC is chosen. `codecEncoders('av1')` = x264 (CPU) + nvenc, so `pickFormatEncoder`/`runFormatTests` offer AV1 on every PC; `hardware.ts` format test retries with libaom when SVT-AV1 fails; `FORMAT_TESTS_VERSION` 2 so cached results are redone. `-forced-idr` added for libsvtav1 (UNVERIFIED until the new binary exists).
- cp4: AV1 format note, label "CPU (SVT-AV1)", quality detail "SVT-AV1 CRF n", `checkOutput` cpuCanDo true, estimate rate `av1:x264` 0.07 core-s/MPF (rough, about x265 speed; needs measurement once the binary exists).
- cp5 tests: new `test/av1Cpu.test.ts`; `outputLimits.test.ts` expectation updated.

## Not done (blocked)
- cp2 rebuild: `npm run build:ffmpeg` downloaded 10/12 sources; `ffmpeg.org/releases/ffmpeg-6.1.1.tar.xz` "fetch failed" (twice) and SVT-AV1 on gitlab.com returned HTTP 406 (also with a User-Agent header added to build.mjs). Nothing was extracted or built; vendor/ffmpeg is unchanged (no libsvtav1), so the real-encode test is SKIPPED here. svt-av1 sha256 in versions.json is still null. The msys2 `build_svt_av1` function is untested.
- Full `npm test` not run (partial; run in the follow-up).
- Lane B worktree vendor/ffmpeg + artifacts/ffmpeg must be refreshed by the manager after the follow-up.

## Tests (real output)
`npm run typecheck`: clean.
`node --import ./test/ts-hooks.mjs --test test/av1Cpu.test.ts test/outputLimits.test.ts test/hdrEncode.test.ts test/export.test.ts test/estimate.test.ts`: tests 40, pass 39, fail 0, skipped 1 (real libsvtav1 encode: "this FFmpeg build has no libsvtav1").

## Deviations
- Touched src/main/hardware.ts, src/main/render.ts (comment), src/shared/outputLimits.ts and src/shared/estimate.ts beyond the Owns list; required for AV1 to be offered/estimated on CPU.
- Until the binary has libsvtav1, an app run with the current vendor/ffmpeg falls back to libaom (generic-C build, very slow) for CPU AV1 through the format test fallback.
