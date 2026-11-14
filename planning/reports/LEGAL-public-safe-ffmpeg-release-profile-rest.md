# LEGAL-public-safe-ffmpeg-release-profile-rest — report

Agent: claude-opus
Result: done (all 6 checkpoints; one release blocker found and queued as 3600os2c)

## Journey status
No creator journey changed in private/dev builds (private args pinned byte-identical by tests). Public-safe (release) builds: export H.264/AAC works through Windows encoders; video thumbnails/stills do NOT yet (blocker below, 3600os2c).

## What and why
Owner decision 2026-11-13 02:15: release builds ship the LGPL public-safe FFmpeg; H.264/AAC only via Windows encoders.

| cp | Result | Commit |
|---|---|---|
| 1 Rebuild public-safe FFmpeg with Media Foundation | `ffmpeg:audit --details` PASS, 22 encoders incl. h264_mf + aac_mf; sha256 ffmpeg.exe `53524504…7112`, ffprobe.exe `690ded46…66e7`; buildconf in docs/CODEC-LICENSING.md | 1b9e27f62 |
| 2 AAC → aac_mf | earlier session; now proved with the rebuilt binary: "real encode: public-safe H.264 + AAC args make an H.264/AAC MP4 through Media Foundation" via vendor/ffmpeg-public-safe | b71a5187b |
| 3 Remaining GPL call sites | earlier session | e138056c5 |
| 4 "Uses Windows encoder" badge | badge + pros/cons tip on H.264 rows (Advanced › Format and encoder) in public-safe builds; layout fixed (badge shares the note cell of the 3-column `.format-row` grid); help page + screenshot | 22f2d7dac |
| 5 LGPL notices | earlier session (code); About screenshots taken this session | 03085ec1c |
| 6 SBOM, full checks, dist:release, release gate | see below | final commit |

cp6 extras (same commit): `npm run sbom:legal -- --ffmpeg-dir vendor/ffmpeg-public-safe` (scripts/legal/sbom.mjs option) regenerated docs/legal/SBOM.md/.json with the public-safe binary; Edit master (MOV) hidden in public-safe like HEVC/JPEG 2000 (`proresEncode` capability; saved choice → MP4 H.264 with a notice), because the public-safe binary has no prores_ks and the row would otherwise show a raw FFmpeg error; test fixture in test/mediaTabPreviewsPackaged.test.ts made profile-neutral (PNG + VP9 instead of default mjpeg/mpeg4).

## Tests and checks (real output)
- `npm run typecheck`: clean (after every change).
- Targeted: public-safe call-site + exportGoals tests 27/27 pass (with vendor/ffmpeg-public-safe); exportCodecs/ffmpegSelfBuildPath/publicSafeMontage 20/20; checkRegistry 2/2.
- Full suite run 1 (before dist:release): 4796 tests, 4795 pass, 1 fail (`every planning/app/checks/*.mjs has a // check: registry tag` — my two new check files; fixed, re-run 2/2).
- Full suite run 2 (after dist:release + ProRes change): 4797 tests, 4786 pass, 4 fail, all in test/mediaTabPreviewsPackaged.test.ts. Cause: that test uses `dist/win-unpacked/resources/ffmpeg` when present, which is now the public-safe binary. After making the fixture profile-neutral: 2/4 pass, 2 fail verbatim:
  - `image and video stills are produced with packaged-layout ffmpeg` — `AssertionError: video thumb missing: null`
  - `single-frame still write accepts -update 1 (FFmpeg 6 image2)` — `Automatic encoder selection failed Default encoder for format image2 (codec mjpeg) is probably disabled.`
  These are a REAL release bug (below), not quarantined; fix queued as 3600os2c.
- `npm run build`: ok.
- `npm run dist:release`: exit 0; packaged audit `dist\win-unpacked\resources\ffmpeg\ffmpeg.exe … 22 encoders … PASS`; no npm static binary leaked (dist.mjs check).
- `npm run ffmpeg:release-gate -- --resources dist/win-unpacked/resources --source-dir artifacts/ffmpeg/source` → `PASS: public-safe FFmpeg release gate`.

## In-app checks (desktop mode, `npm run build:public-safe`, node planning/app/checks/3600os2b-legal-shots.mjs)
- About: FFmpeg line names the LGPL build; LGPL-3.0 text shown — planning/app/shots/3600os2b-about-notices.png, 3600os2b-about-lgpl.png. PASS.
- Export › Advanced › Format and encoder: "Uses Windows encoder" on MP4 and MKV H.264, tip lists pros/cons — 3600os2b-export-badge.png, 3600os2b-export-badge-tip.png. PASS (docs/help/video/images/export-os-encoder-badge.png).
- All themes (studio, hardware, gray, pink, light, mirage + high contrast): badge uses the shared Badge muted token per theme (computed colours in the check output), Light shot reviewed: readable, tip inside the dialog — 3600os2b-export-badge-<theme>.png (Light committed; others local).
- Harness note: a dev run takes FFmpeg from `vendor/ffmpeg` (private, no Media Foundation), where H.264 shows "Error splitting the argument list: Option not found". The check therefore runs from an empty working folder (new `cwd` option in checks/lib/fresh.mjs) so the app falls back to npm ffmpeg-static (has h264_mf). Packaged release builds use resources/ffmpeg (public-safe, gate-checked).

### Self-review table (Size small UI part)
| element | intended | app | status |
|---|---|---|---|
| badge on H.264 rows | shared Badge + InfoTip, public-safe only | shown on MP4/MKV H.264, none on others; none in private build | fixed (first shot broke the row grid → moved into note cell) |
| pros/cons tip | OS_ENCODER_PROS/CONS | 3 pros, 4 cons | ok |
| themes | readable in all | muted token per theme, Light checked by eye | ok |

## Codex decisions
- mjpeg NOT added to the public-safe allow-list (registry says patent pending-review; allow-list changes only by owner/legal decision). Stills will be routed to PNG in public-safe (3600os2c).
- Edit master hidden in public-safe (safest: hide over showing a broken row).
- `dist:release` was run here as the task requires; the stable-identity package in `dist/` was never launched or installed.

## Deviations
- Edited outside Owns (minimal, needed by the checkpoints): src/renderer/src/components/ExportSetup.tsx + new OsEncoderBadge.tsx (cp4 badge), src/shared/exportFormats.ts (ProRes hide), scripts/legal/sbom.mjs (--ffmpeg-dir, cp6), package.json scripts `build:public-safe`, `sbom:legal`, planning/app/checks/lib/fresh.mjs (`cwd` option; another session's uncommitted `ensureCheckStats` lines in that file were left uncommitted).
- New helper planning/app/checks/wait-for-text.mjs (foreground wait for a background build).

## Remaining lawyer-review items
1. FFmpeg software decoders (h264, hevc, aac …) stay inside the public-safe binary (CODEC-LICENSING "Decoding").
2. Whether Windows Media Foundation encoders (h264_mf/aac_mf) cover the application's patent position — engineering assumption only, not a clearance.
3. mjpeg (baseline JPEG) for internal stills: allow-list it, or keep PNG routing (3600os2c).
4. prores_ks (Edit master) authorization (already a packet item).
5. Electron/Chromium ffmpeg.dll decode stack (SBOM).
6. Corresponding-source archive in artifacts/ffmpeg/source must match each released binary (gate checks presence, not content).

## Follow-ups
- planning/queue/3600os2c-LEGAL-public-safe-stills-without-mjpeg.md (route stills to PNG in public-safe; fixes the 2 failing tests).
- Manager: `dist/` in lane A now holds a public-safe stable-identity package (Montage-Maker-Setup-1.6.10.exe, win-unpacked). test/mediaTabPreviewsPackaged.test.ts stays 2-red while it is there, until 3600os2c lands. Manager: delete dist/win-unpacked if a green lane A suite is needed before that.
- Manager (unchanged from the parent task): release-auto.ps1 wiring of `dist:release` + `ffmpeg:release-gate`.
