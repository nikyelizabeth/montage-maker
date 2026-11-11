# RESEARCH-codec-alternatives-sources-and-interop (queue 3514ec) — report

Agent: claude-opus
Date: 2026-11-11
Result: partial (CP2 to CP5 done or blocked with a reason; CP1 blocked: no web access; the rest is in follow-up planning/queue/3514ec2-RESEARCH-codec-sources-noprop-dll-headroom.md)

Journey status: no journey stage changed. This is research only: no product code, no export default, no binary and no FFmpeg build were touched.

## What / why
This task finishes what 3514e could not do: the interop tests, the Chromium playback audit, the long-form runs and the primary sources. It is evidence only.

## Checkpoints
| CP | Status | Evidence |
|---|---|---|
| 1 Primary sources | **blocked: no web access.** No fetch or search tool was available in this session. | CODEC-ALTERNATIVES.md now gives one stated reason for every remaining *(unverified)* marker and lists the pages to fetch in §7. The counsel questions for items 13/20/27/30/31/34/35/46 are in LEGAL-REVIEW-PACKET §6.3. |
| 2 Editor imports | done for VLC (automated). Resolve, AME and HandBrake: "could not automate" with the reason. Premiere is not installed. | `codec-bench --keep` added. New `npm run codec:interop` (planning/app/checks/codec-interop.mjs). Table in benchmark doc §8. Raw: planning/reports/codec-interop-electron45-proprietary.md |
| 3 Chromium playback | done for Electron 45.2.3 / Chromium 156.0.8078.80 with the default ffmpeg.dll. Renderer playback paths audited (25 sites). The no-proprietary DLL swap is **blocked**: the zip is not cached and there is no web access. The expected effect is written down as an unverified prediction. | benchmark doc §8–9 |
| 4 Long-form runs | done: 120 s at 1080p30 and 4K30 for DNxHR HQX, FFV1, libx264, h264_nvenc and av1_nvenc. Quiet: lanes B and C were idle. Item 39 (audio headroom) **not done** and moved to 3514ec2. | benchmark doc §7. Raw: planning/reports/codec-bench-*-long120s-*.{json,md} |
| 5 Matrix + counsel questions | done: matrix rows 2–6, 9, 17, 19, 20 updated, plus the recommendation addendum. LEGAL-REVIEW-PACKET §6.3 has questions 21–35. | CODEC-ALTERNATIVES.md §4, §6, §7 |

## Key findings (measured)
- **Chromium plays:** H.264 MP4, HEVC MP4 (this PC has platform HEVC), AV1, VP9, H.264 4:2:2 10-bit intra in MKV, PNG (with alpha) and VP9 alpha WebM (alpha kept, 129/255). Audio: AAC, MP3, Opus, FLAC, PCM, and Opus/MP3/FLAC inside MP4.
- **Chromium does not play:** ProRes (the current Edit master), DNxHR MOV, DNxHR MXF, CineForm, FFV1, UT Video, MJPEG MOV, qtrle, TIFF, EXR, DPX, AC-3. Switching the master from ProRes to DNxHR does not change in-app playback, because neither plays.
- **VLC 3** opens everything except EXR and DPX ("Unidentified codec").
- **Editor preview depends on H.264/AAC.** It plays x264 `.mp4` and AAC `.m4a` proxies. A no-proprietary ffmpeg.dll would therefore break preview itself, so WebM proxies are needed first.
- **Alpha proxy matrix:** Chromium draws the VP9 yuva420p alpha proxy with BT.601 (6.8 vs 13.8) while opaque HD files are drawn with BT.709. This is a possible small colour shift in preview only, and goes to 3514ec2 CP4.
- **The x264 4:2:2 intra MOV (`ai13`) is broken in Chromium too** (empty frame). This confirms matrix row 17.
- **The short runs in 3514e understated the fast encoders**, because reading the FFV1 reference capped them at about 61–80 fps. Long-form numbers: DNxHR HQX 87 fps at 1080p (2.9x realtime), ≥ 22.9 fps at 4K; FFV1 55 / ≥ 14.3; libx264 39.2 / 9.6; h264_nvenc 319 / 76.9; av1_nvenc 353 / 77.3. 4K AV1 decodes at only 23.8 fps in the shipped FFmpeg (no dav1d).

## Tests / commands (real output in the session)
- `npm run codec:bench -- --set pro1080 --seconds 2 --keep %TEMP%/mm-interop`: 16/16 ok
- `npm run codec:bench -- --set video1080 --seconds 2 --only ... --keep ...`: 6/6 ok
- `npm run codec:bench -- --set images --seconds 1 --keep ...`: 5/5 ok
- `npm run codec:interop -- --dir %TEMP%/mm-interop --make-extra --tag electron45-proprietary`: 22 extras ok, 49 files tested (table in the raw report)
- 6 long-form runs (commands in benchmark doc §7), all ok
- `npm run typecheck`: clean (tsc --noEmit, no output)
- Full npm test / build: not run. No source under src/ or test/ changed; only planning scripts, docs and one package.json script line.

## Deviations
- The task says 2–5 min long-form runs. 120 s was used so that each run fits the 10-minute command limit. 4K masters used `--sink null`, because files of about 13 GB / 35 GB would be too large for temp.
- `package.json` gained the `codec:interop` script line (outside Owns). It is needed because agents may only run scripts through npm (CURRENT-RULES §9).
- VLC colour is measured from its snapshot conversion and is reported as such, not as a VLC display error.

## Manager: delete
- `planning/QUIET` (stale, left over from DAW-ASIO2b; agents cannot move files) → planning/_to_delete/.

## Follow-ups
- planning/queue/3514ec2-RESEARCH-codec-sources-noprop-dll-headroom.md: CP1 sources, the no-prop DLL swap, item 39 headroom, the alpha matrix, optional by-hand editor imports.
