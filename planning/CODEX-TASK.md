## STATE (updated 2026-11-14 by claude-opus)
Last commit: (cp1 commit, see git log)
Done: cp1 (public-safe FFmpeg rebuilt with Media Foundation: audit PASS 22 encoders incl. h264_mf+aac_mf; hashes + buildconf in CODEC-LICENSING.md; audit --details prints them; real H.264+AAC encode via vendor/ffmpeg-public-safe 27/27); cp2 (AAC -> aac_mf in public-safe: audioEncodeArgs/aacArgs/codecInfo, MP3 refused+hidden helpers, registry aac_mf implemented; resolveBuildProfile moved to codecBackends, re-exported by exportFormats); cp3 (proxies VP9-in-mp4, home previews VP9, hardware sample h264_mf, split keep-format helpers publicSafeKeepVideo/Audio, splitVideo HDR tone-map for h264_mf, audioEncode MP3 refused; test/publicSafeMainCallSites.test.ts)
; cp5 code (scripts/ffmpeg/notices.mjs stages LGPL/GPL texts + NOTICE next to ffmpeg.exe, build.mjs calls it, release gate requires them, About shows LGPL text via LegalNotices.tsx + noticesFor(profile))
Next action: cp4 commit (badge + help; shot needs the packaged dist:release app because dev runs use the private vendor/ffmpeg without MF), cp5 About shot taken (planning/app/shots/3600os2b-about-*.png), cp6 sbom:legal --ffmpeg-dir, full checks, dist:release + release gate
Failing: none
Files in progress (uncommitted): src/renderer/src/components/OsEncoderBadge.tsx, ExportSetup.tsx, docs/help/video/export-normal-advanced.md, scripts/ffmpeg/build-app-profile.mjs, scripts/legal/sbom.mjs, package.json (build:public-safe, sbom:legal)

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: LEGAL-public-safe-ffmpeg-release-profile-rest
Release: 1.6.11
Lane: A
Overlap-ok: yes
Size: large
Depends: LEGAL-public-safe-ffmpeg-release-profile (done, see planning/reports/LEGAL-public-safe-ffmpeg-release-profile.md)
Owns: src/shared/audioQuality.ts, src/main/audioEncode.ts, src/main/convert.ts, src/main/extract.ts, src/main/proxies.ts, src/main/split.ts, src/main/splitVideo.ts, src/main/hardware.ts, src/main/projectPreviews.ts, src/shared/codecBackends.ts, src/shared/osEncoders.ts, src/main/encoderArgs.ts, src/renderer/**/About*, src/renderer/**/Legal*, package.json (build/extraResources only), scripts/ffmpeg/*, docs/CODEC-LICENSING.md, docs/legal/SBOM.md, docs/legal/DISTRIBUTION-PROFILES.md, docs/help/**, test/
Must-not-touch: planning/release-auto.ps1 (owner never-edit list; the manager wires the gate), native/, scripts/ffmpeg/versions.json private flags
Patent: none known (routing to OS encoders, no copied feature)

## Owner decision (recorded)
2026-11-13 02:15 PT, owner: release builds use the FFmpeg public-safe profile (LGPL; no --enable-gpl / --enable-nonfree / libx264 / libx265); private builds unchanged. H.264/HEVC/AAC in release builds only through Windows encoders (h264_mf/hevc_mf/aac_mf, "Uses Windows encoder" badge) or GPU encoders that pass their test.

## Manager decisions already made (by the parent task, Claude)
- Public-safe allow-list (Windows) now has h264_mf and aac_mf; public-safe configure adds --enable-mediafoundation (profiles.json addFlags). HEVC stays OFF in public-safe (hevcEncode guard; hevc_mf needs the Store extension) until a separate decision.
- CPU-kind H.264 export in public-safe = h264_mf (encoderArgs.videoEncodeArgs). Benchmark sources = VP9 MKV, demo media = VP9 WebM + Opus, animated WebP = PNG-in-MOV in public-safe. Private arguments unchanged (tests pin them).
- Release gate = `npm run ffmpeg:release-gate` (scripts/ffmpeg/release-gate.mjs); release packaging = `npm run dist:release`. release-auto.ps1 was NOT edited (owner never-edit list); the manager switches `npm run dist:stable` â†’ `npm run dist:release` and adds `npm run ffmpeg:release-gate -- --resources <MainRepo>\dist\win-unpacked\resources --source-dir <MainRepo>\artifacts\ffmpeg\source` after packaging, plus `--assets <names>` after the draft upload.
- Decoders: no change (FFmpeg software h264/hevc/aac decoders stay in the public-safe binary); listed as a counsel question in docs/CODEC-LICENSING.md.

## Checkpoints
1. Rebuild the public-safe FFmpeg with Media Foundation: `npm run build:ffmpeg -- --profile public-safe` (via planning/hw.ps1 if it needs the lock). Done when `npm run ffmpeg:audit -- --profile public-safe --os win vendor/ffmpeg-public-safe` passes AND lists h264_mf + aac_mf, and the sha256 of ffmpeg.exe/ffprobe.exe + `-buildconf` are recorded in docs/CODEC-LICENSING.md ("Public-safe release profile").
2. AAC in public-safe â†’ aac_mf: route `audioEncodeArgs` (src/shared/audioQuality.ts) and convert.ts's `-c:a aac` through the profile (mfAudioArgs; aac_mf accepts 96/128/160/192 kbps stereo only: map bitrates, refuse >2 channels with a clear message or downmix per existing rules); registry aac_mf status â†’ implemented. Done when test/exportGoals.test.ts shows mp4-h264 OFFERED in public-safe Windows (update its assertion), a unit test pins private args unchanged, and a real encode with the rebuilt binary makes an H.264+AAC MP4.
3. Remaining hard-coded GPL/patent encoders: hardware.ts:295 (probe sample), projectPreviews.ts:~690, proxies.ts:~252, split.ts (x264/x265/libmp3lame), splitVideo.ts, extract.ts precise cut, audioEncode.ts + audioQuality.ts libmp3lame (MP3 not in public-safe: hide/refuse with a reason). Each routes by `resolveBuildProfile()`; INTERNAL_ENCODER_USES updated. Done when a test (extend test/publicSafeCallSites.test.ts) asserts every public-safe call-site encoder is in allowedEncoders('public-safe','win') and private args are byte-identical, and `grep -rn "libx264\|libx265\|libmp3lame" src` shows only private-profile branches.
4. Export UI: "Uses Windows encoder" badge + pros/cons info tip (OS_ENCODER_BADGE/PROS/CONS) on H.264 in public-safe builds; follows ux-guidelines, shared components, all-themes screenshot self-check (Size small UI part: self-review table in the report, no separate UIREVIEW unless the change grows).
5. LGPL notices: About/Legal page shows the FFmpeg LGPL-3.0 licence text, notices and the corresponding-source pointer; the installer folder gets the same text (build extraResources). FFmpeg stays a separate executable. Done when a test finds the notice text in the packaged resources list and the About page renders it (harness screenshot in desktop mode).
6. `node scripts/legal/sbom.mjs` (add an npm script if refused) to regenerate docs/legal/SBOM.md with the public-safe binary; full `npm test`, typecheck, build; `npm run dist:release` in this worktree then `npm run ffmpeg:release-gate` â†’ PASS (quote output). Report planning/reports/LEGAL-public-safe-ffmpeg-release-profile-rest.md with remaining lawyer-review items.

## Rules
No purchases, no publishing, no repo visibility changes. ASIO stays off in release builds. This does not make the build "cleared".
