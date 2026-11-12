# Report — RESEARCH-codec-alternatives-feasibility (queue 3514e)

Agent: claude-opus
Result: partial — decision matrix + recommendation delivered from real audits/benchmarks; primary-source
licence quotes, editor-import and Chromium playback tests moved to follow-up **3514ec**; packaging fix
queued as **3514eb**.

Journey status: no creator journey changed (research only; no product code touched).

## What and why
Owner asked for a technical + licensing feasibility study of codec alternatives (research + ranked matrix
only, no implementation, no default change). Delivered:
- `docs/legal/CODEC-ALTERNATIVES.md` — packaged-binary audit, backend-registry fit, 25-row decision matrix
  (class a/b/c, verified/partly/not tested), ranked recommendation, counsel questions in the three required
  categories, explicit "not done" list.
- `docs/benchmarks/codec-alternatives-1.6.10.md` — method, limits and results of 6 benchmark sets.
- `planning/app/checks/codec-audit.mjs` (`npm run codec:audit`) and `planning/app/checks/codec-bench.mjs`
  (`npm run codec:bench -- --set …`); raw output in `planning/reports/codec-audit.*`, `codec-bench-*.{json,md}`.
- Follow-ups: `planning/queue/3514eb-FIX-package-drop-unused-ffmpeg-fallbacks.md`,
  `planning/queue/3514ec-RESEARCH-codec-alternatives-sources-and-interop.md`; proposed build task
  `planning/replan/proposed-tasks/PROPOSED-royalty-free-master-profiles.md`; original task text saved to
  `planning/roadmap/tasks/RESEARCH-codec-alternatives-feasibility-original.md`.

## Key findings (all from commands run in this session)
1. **The packaged build still ships three unused FFmpeg builds** (~191 MB): gyan `6.1.1-essentials` ffmpeg
   (with Media Foundation encoders) and FFmpeg **4.0.2** ffprobe x64 + ia32, via `build.asarUnpack`. The app
   runs the self-built `6.1.1-montage-mirage` binaries. → 3514eb (recommendation #1).
2. Shipped self-built FFmpeg: no Media Foundation, no libopenh264, **no libdav1d** (AV1 decode 12 fps at 4K),
   no Vulkan encoders. dnxhd, cfhd, ffv1, utvideo, png/tiff/exr/dpx all encode + decode.
3. **DNxHR HQ = Edit master (prores_ks HQ) quality at 2x the encode speed** (45.1 vs 44.1 dB Y, 41 vs 20 fps).
4. **CineForm encodes well (alpha works) but FFmpeg's cfhd decoder is slow** (30–64 fps at 1080p) — fine as a
   master/hand-off, poor as an internal proxy. UT Video is the fastest lossless proxy (629 fps decode).
5. **x264 4:2:2 10-bit all-intra in MOV is broken** (tagged `ai13`, misdecodes: 5.7 dB); fine in MKV.
6. `h264_mf` works through FFmpeg with no native adapter (needs `--enable-mediafoundation`); software HEVC MFT
   is not available on this PC, only the GPU MFT.
7. QSV/AMF untested (no Intel/AMD encoder device active on the test PC).
8. The shipped `ffmpeg -version` configure line contains the builder's local path incl. user name (F3).

## Commands and real output
- `npm run codec:audit` — ran; output in `planning/reports/codec-audit.md` (binaries table quoted in
  CODEC-ALTERNATIVES.md §1; packaged dist `dist/win-unpacked`, Electron 45.2.3).
- `npm run codec:bench -- --set audio` — 7/7 OK.
- `npm run codec:bench -- --set pro1080` — 16/16 encoded; first two runs had a **measurement bug** (MOV/MP4
  outputs one frame out of alignment, all ~30 dB); fixed with frame-index alignment, verified (`--debug`) and
  re-run. Only the third run's numbers are used.
- `npm run codec:bench -- --set video1080` — 8/10 OK; `h264_qsv`, `h264_amf`: "Conversion failed!" (no device).
- `npm run codec:bench -- --set video1080 --fps 60 --seconds 5` — 8/10 OK (same two fail).
- `npm run codec:bench -- --set video4k` — 7/7 OK.
- `npm run codec:bench -- --set images` — 5/5 OK.
- `npm run codec:bench -- --set mf1080 --ff node_modules/ffmpeg-static/ffmpeg.exe` — 5/6 OK; `hevc_mf`
  software: "Conversion failed!".
- No typecheck/test run: no `src/` or `test/` file changed (only two `package.json` script entries pointing at
  planning scripts).

## Agent decisions
- **Depends 3514d not met, proceeded anyway:** 3514d was superseded (`planning/_to_delete/3514d-superseded-ui-only-profile.md`)
  and is not queued anywhere, so waiting would never end. The study only needs the registry's shape, which is
  written in CODEC-ALTERNATIVES.md §2. The manager should re-queue 3514d as a build task. 3495f3 is done
  (docs/legal/SBOM.md exists).
- **No web access in this session**: licence statements reuse sources already cited in CODEC-LICENSING.md /
  SBOM.md; everything else is marked *(unverified)* and is checkpoint 1 of 3514ec. No legal conclusions drawn.
- Benchmark durations 2–10 s instead of 2–5 min (10-min command cap, and three passes per row); synthetic
  noisy source; not run in QUIET mode. Stated in the benchmark doc; long runs are in 3514ec.
- Used the gyan fallback binary (already shipped) only to measure Media Foundation encoders, read-only.
- `package.json`: added `codec:audit` and `codec:bench` scripts (rule §9: scripts run through npm).

## Not done (→ 3514ec)
Primary-source quotes (OpenH264, Microsoft MF/HEVC extensions, CineForm, Avid, Sisvel, Via LA, Access
Advance), patent-expiry table, vendor/SDK/service comparisons, platform acceptance table, editor import tests
(Resolve, AME, HandBrake, VLC installed; Premiere absent), Chromium playback + no-proprietary ffmpeg.dll test,
long-form quiet-PC runs, audio headroom with proxies. Item 15 (CLAP, WASAPI exclusive) belongs to the
plugin/ASIO tasks, not codec work.

## Deviations
- Report only; no review agent run (research doc, no product code).
- Manager: 3514d needs re-queue; F3 (path in FFmpeg configure line) is for the lane B FFmpeg build owner.
