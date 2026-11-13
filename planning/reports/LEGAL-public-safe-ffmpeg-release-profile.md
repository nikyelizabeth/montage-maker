# LEGAL-public-safe-ffmpeg-release-profile

Agent: claude-opus
Result: partial (owned scope done; the rest is in planning/queue/3600os2b-LEGAL-public-safe-ffmpeg-release-profile-rest.md)

Journey status: no journey stage changed. Private builds behave exactly as before (tests pin the private arguments). Public-safe builds get H.264 through Windows Media Foundation; MP4 export there stays unavailable until AAC is routed to aac_mf (follow-up cp2).

## What and why
The owner decided on 2026-11-13 at 02:15 that release builds use the LGPL public-safe FFmpeg, with H.264/AAC only through Windows encoders. This task also finishes the parts of the two earlier reports that this decision unblocks:
- **CODEC-os-encoders-for-licensed-codecs** (partial): h264_mf is now `implemented` and allowed in public-safe Windows, and aac_mf is allowed in the binary. The probe/default selection, the badge UI and the AAC audio route are moved to 3600os2b.
- **EXPORT-os-encoders-default** (blocked): this was a duplicate. No separate work is needed.

### Changes
- **Profile (cp1):** `scripts/ffmpeg/profiles.json`
  - The public-safe Windows allow-list now includes `h264_mf` and `aac_mf`.
  - New `addFlags: ["--enable-mediafoundation"]`. `profiles.mjs` applies it before `--extra-version`, and leaves it out on Linux/macOS.
  - Private flags still equal versions.json (tested).
- **Registry:** `src/shared/codecBackends.ts`
  - `h264_mf` is implemented and allowed in public-safe on Windows. `aac_mf` is allowed but still `planned`, because the audio path is not wired yet.
  - HEVC stays off in public-safe.
  - INTERNAL_ENCODER_USES has new rows for demo, benchmark, WebP and CPU H.264 export.
- **Call sites (cp2, owned files):**
  - `encoderArgs.videoEncodeArgs`: the CPU kind uses h264_mf in public-safe.
  - New pure helpers: `benchSourceArgs` (VP9 MKV), `demoMediaArgs` (VP9 WebM + Opus) and `webpConvertArgs` (PNG-in-MOV). They are used by `benchmark.ts`, `demo.ts` and `animatedWebp.ts`.
  - Segments and the lossless temp file already used FFV1 in public-safe.
- **Packaging (cp3):** the existing `dist.mjs --profile=public-safe` already drops ffmpeg-static/ffprobe-static and checks `app.asar`. New `npm run dist:release` = `dist.mjs stable --profile=public-safe`.
- **Release gate (cp4):** new `scripts/ffmpeg/release-gate.mjs` (`npm run ffmpeg:release-gate`). It refuses the release when:
  - `-buildconf` contains `--enable-gpl`, `--enable-nonfree`, libx264 or libx265;
  - the binary has an encoder that is not on the allow-list;
  - `h264_mf` or `aac_mf` is missing;
  - an npm static binary is packaged (unpacked or inside app.asar);
  - the corresponding-source archive is missing locally, or from the draft release when `--assets` is given.
- **Docs (cp1/cp6):** `docs/CODEC-LICENSING.md` has a new section "Public-safe release profile" covering the exact configure flags, packaging, the gate, the encoder routes and the decoding question for counsel.

## Codex decisions
- **release-auto.ps1 not edited.** The owner never-edit list (CURRENT-RULES section 2) wins over the task's "Owns: release-auto.ps1 (gate only)". Manager, please wire these into release-auto.ps1:
  - replace `npm run dist:stable` with `npm run dist:release`;
  - after packaging, add `npm run ffmpeg:release-gate -- --resources "$MainRepo\dist\win-unpacked\resources" --source-dir "$MainRepo\artifacts\ffmpeg\source"`;
  - after the draft upload, add the same command with `--assets <asset names>`.
  - Note: the gate will refuse until the public-safe FFmpeg is rebuilt with Media Foundation (3600os2b cp1).
- **HEVC stays off in public-safe**, even though the owner text names hevc_mf. The export guard already hides HEVC there, and hevc_mf needs the user's Store extension. Safest option: don't expose it.
- **Benchmark sources use VP9 instead of FFV1.** Grain makes FFV1 1080p sources hundreds of MB.
- **package.json:** two script lines added (`ffmpeg:release-gate`, `dist:release`). This goes slightly beyond "build/extraResources only", but CURRENT-RULES section 9 requires a package.json script to run own scripts.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/publicSafeCallSites.test.ts test/codecBackends.test.ts`: tests 23, pass 23, fail 0.
- `test/publicSafeCallSites.test.ts` after adding real encodes: tests 6, pass 6, fail 0.
  - The H.264 encode ran through `node_modules\ffmpeg-static\ffmpeg.exe`. The output was "h264_mf via …ffmpeg-static\ffmpeg.exe", and probing the file showed "Video: h264". This is a real Media Foundation encode on this PC.
  - The public-safe arguments also produced real files of each royalty-free kind: VP9 WebM + Opus, VP9 MKV and PNG MOV.
- `test/ffmpegReleaseGate.test.ts`: tests 4, pass 4, fail 0.
- `test/exportGoals.test.ts`: tests 12, pass 12, fail 0. One assertion was updated: MP4 H.264 is still unavailable in public-safe, but the reason is now "AAC isn't included in this build" because H.264 itself resolves to h264_mf.
- `npm run typecheck`: clean.
- Full suite (`node --import ./test/ts-hooks.mjs --test … --test-reporter=dot`): tests 4600, pass 4594, fail 0, skipped 6. The first full run had 1 failure (the exportGoals assertion above), which was fixed and re-run.
- `npm run build`: ok.
- `npm run docs:map`: "Generated docs/MAP.md (2010 inventoried files)".
- `npm run ffmpeg:audit -- --profile public-safe --os win vendor/ffmpeg-public-safe`: "20 encoders … PASS". This binary predates this change: it has no h264_mf/aac_mf, so the new release gate would refuse it. It must be rebuilt (3600os2b cp1).

## Not verified here
- No public-safe FFmpeg rebuild was done (a long MSYS2 build).
- No `dist:release` package was built, and the gate was not run against a real package.
- No in-app export was run.
- The About/Legal LGPL notice (cp5) and the installer notice are not done: they need renderer files outside this task's Owns. They are in the follow-up.

## Still needs a lawyer's review
- Whether OS-provided H.264/AAC encoders (Media Foundation) cover the application's patent position when distributed publicly.
- The FFmpeg software H.264/HEVC/AAC decoders that remain in the public-safe binary (import, probe, thumbnails).
- Electron's ffmpeg.dll decode paths (see docs/legal/SBOM.md).
- LGPL-3.0 obligations for a separately shipped ffmpeg.exe (notices, source offer, replaceability).
- AV1/VP9/Opus patent status (still "royalty-free" as an engineering note only).

## Follow-ups
- planning/queue/3600os2b-LEGAL-public-safe-ffmpeg-release-profile-rest.md covers: the rebuild with MF and its hashes, AAC → aac_mf, the remaining call sites (hardware, projectPreviews, proxies, split, splitVideo, extract, audioEncode, MP3), the badge UI, the LGPL notices and the SBOM regeneration.

## Manager: delete
- planning/queue-hold/CODEC-os-encoders-for-licensed-codecs-waiting.md: superseded by this task and 3600os2b (agents cannot move files).

Commits: see CODEX-LOG.md line for LEGAL-public-safe-ffmpeg-release-profile.
