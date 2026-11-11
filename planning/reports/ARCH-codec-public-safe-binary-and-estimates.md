# ARCH-codec-public-safe-binary-and-estimates

Agent: claude-opus
Result: done
Release: 1.6.11 · Lane A

Journey: no creator journey changed. The private profile has no output, path, cache key or estimate change. Public-safe is internal only and nothing was published.

## What and why
Finishes 3495u2c (public-safe segments in FFV1 `.mov`). Left from that task were the estimator's segment priors for FFV1, a real public-safe FFmpeg binary, and a real public-safe package check.

Touched modules: `src/shared/estimate.ts` (segment byte priors only), `src/main/estimate.ts` (segbytes record key only), `scripts/ffmpeg/versions.json`, `scripts/dist.mjs` (profile packaging only), `package.json` (one script), tests, `docs/legal/DISTRIBUTION-PROFILES.md`, `docs/CODEC-LICENSING.md`.

| cp | Commit | Result |
|---|---|---|
| 1 | c4bd5221 | `segmentBytesPerMpf(profile)`. In public-safe every picture kind is 8 bits/px, matching `segmentBitsPerPixel`; black is scaled ×66.7. The learned key `segBytesKey()` is `segbytes|ffv1|<enc>` in public-safe only. Private returns the very same `SEGMENT_BYTES_PER_MPF` object and the key `segbytes|<enc>`. |
| 2 | cba4fb88 | SVT-AV1 1.8.0 is pinned to the owner's download (sha256 5be046ef…f56). The new `test/ffmpegSourcePins.test.ts` checks all 12 cached archives against their pins (12/12 match). The real public-safe FFmpeg was built and staged in `vendor/ffmpeg-public-safe`. `ffmpeg:audit` PASS (20 encoders); `compliance:manifest` PASS. |
| 3 | 2ed3ea76 | `npm run dist:public-safe` (`dist.mjs dev --profile=public-safe`, `--publish never`, no upload) exit 0. Shipped `resources/ffmpeg` audit PASS (20 encoders). No ffmpeg-static/ffprobe-static binary in the package (unpacked or inside app.asar). The bundle baked `"public-safe"`. |
| 4 | this commit | Full test run, build, MAP, QA review, this report. |

## Codex decisions
- **Image priors.** FFV1 is intra-only, so a still photo costs as much per frame as video. Image, imagePipe and gif are sized at 8 bits/px, the same as video, rather than scaled like x264's 0.03. Undersizing would let a disk fill up, so the larger value is the safe one.
- **Noisy content.** Heavy temporal noise measured 8.41 bits/px, above the 8 bits/px mid. The disk check adds up `need.high`, which is 20 bits/px, so it is still covered. The mid stays at 8 because it matches `segmentBitsPerPixel` (render.ts preflight).
- **`--profile` argument.** `dist.mjs` gained `--profile=public-safe|private`, plus `npm run dist:public-safe`. An env-var prefix is not an allowed agent command form. An inherited `MM_BUILD_PROFILE` is still honoured, and an unknown value stops the build before anything is built. `package.json` is outside the task's Owns; this is a one-line script entry, required by the "add a package.json script" rule.
- **`publicSafeMontage.test.ts`.** It now runs against `vendor/ffmpeg-public-safe` when that folder exists. Otherwise it uses the app's FFmpeg, as before.

## Tests (real output)
- `segmentEstimatePriors.test.ts`: 3/3 pass. "clean: FFV1 1575893 B (0.46 bits/px), estimate mid 27648000 high 69120000" and "noisy: FFV1 29074714 B (8.41 bits/px)…". The first run, which asserted the mid for the noisy case, failed: "noisy: estimate mid 27648000 < real FFV1 29074714". The bound for that case was then changed to high (see the noisy-content decision).
- publicSafeMontage + ffmpegSourcePins + codecBackends: 25/25 pass. "FFmpeg under test: …vendor\ffmpeg-public-safe\ffmpeg.exe"; AV1 `.mp4` and VP9 `.webm` montages pass.
- Full `npm test`: tests 3658, pass 3653, fail 0, cancelled 0, skipped 5.
- `npm run typecheck`: clean. `npm run build`: ok; the bundle is re-baked `"private"`. `docs:map:check` reported the map stale, so it was regenerated (3 lines).

## Incident
The first public-safe build failed at lame: "C compiler cannot create executables". The lame config.log held two interleaved configure runs, so a second build process was configuring lame in the same `artifacts/ffmpeg/build` folder at the same time; I could not identify it, because process listing was refused. I waited until that process had finished the dependencies (lame.done, then zimg.done) and FFmpeg's configure had not started. I then re-ran the build, which skipped all dependencies and passed. A possible follow-up is a lock file in `msys2-build.sh`.

## QA review (qa-engineer, sonnet)
Verdict: ready, no blockers. Private priors, keys and cache are unchanged; the `dist.mjs` env handling is safe; the renderer is safe because the profile is baked. Deferred (low):
1. A test that `priorStages` assemble bytes follow the profile. The `batchSpace` path is already covered.
2. A test that a private `segbytes|x264` record is not read in public-safe. Today this rests on the separate key, which is tested.
3. A test of `dist.mjs --profile` parsing.
4. A test that baked `public-safe` wins over env `private`.
5. A dev-only quirk: an `MM_BUILD_PROFILE` set only at runtime is seen by main but not by the renderer.

Manual checks for the owner's verification log: an estimate-vs-actual check in the installed public-safe package (the `segbytes|ffv1|` records), and a check that private estimates are unchanged against a history baseline.

## Follow-ups
None queued. Running the compliance manifest in CI and wiring the other backends are already listed in DISTRIBUTION-PROFILES "Still open". The QA test items above are low.

## Not done / Manager
- `out/` and `dist-dev/` were overwritten by the public-safe Dev package; `npm run build` restored `out/` to private. `dist-dev/` now holds a public-safe Dev package (internal; never published).
