## STATE (updated 2026-11-11T12:45Z by claude-opus)
Last commit: (this commit) cp3 headroom + report (after 02ba3d34 cp4)
Done: CP4 done; CP3 measured indicative (not quiet, null clock, empty graph); CP1/CP2 blocked (no web access); CP5 could not automate
Next action: none here; follow-up planning/queue/3514ec3-RESEARCH-codec-sources-noprop-dll-quiet-headroom.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: RESEARCH-codec-sources-noprop-dll-headroom
Release: 1.6.11
Lane: A
Size: medium
Depends: RESEARCH-codec-alternatives-sources-and-interop
Owns: docs/legal/CODEC-ALTERNATIVES.md, docs/benchmarks/codec-alternatives-1.6.10.md, docs/legal/LEGAL-REVIEW-PACKET.md (section 6.3 only), planning/app/checks/codec-bench.mjs, planning/app/checks/codec-interop*.mjs, planning/app/checks/codec-headroom*.mjs (new), planning/reports
Must-not-touch: export defaults, preview proxy codecs, shipped binaries, the FFmpeg build, node_modules/electron (use an isolated copy), the installed app, purchases, publishing, sending any email

# Goal
Finish what RESEARCH-codec-alternatives-sources-and-interop (3514ec, report planning/reports/RESEARCH-codec-alternatives-sources-and-interop.md)
could not do: primary-source quotes (no web access there), the no-proprietary `ffmpeg.dll` swap test, audio-engine
headroom while previewing (item 39), and the alpha-proxy colour-matrix question. Research + evidence only.
Keep copyright / patents / trademarks separate.

# Checkpoints
1. Primary sources (needs web access; if none, write "blocked: no web access" and continue with 2-4): fetch every page
   in CODEC-ALTERNATIVES.md Â§7 and replace each *(unverified)* marker with a short quote + URL + fetch date, or
   "could not verify: <why>". Patent-expiry dates always say "unverified until counsel confirms".
   Done when: no *(unverified)* marker remains without a quote or a reason.
2. No-proprietary Chromium: obtain `ffmpeg-v45.2.3-win32-x64.zip` from the Electron v45.2.3 GitHub release (web; record
   sha256), copy `node_modules/electron/dist` to `%TEMP%\mm-electron-noprop\`, replace only its `ffmpeg.dll`, then
   `npm run codec:bench -- --set pro1080 --seconds 2 --keep <dir>` (+ video1080/images as in benchmark doc Â§8) and
   `npm run codec:interop -- --dir <dir> --make-extra --no-vlc --electron %TEMP%\mm-electron-noprop\electron.exe --tag electron45-noprop`.
   Also add one row each for the app's real proxy formats (x264 `.mp4` as made by src/main/proxies.ts make(), AAC `.m4a`,
   VP9 alpha `.webm`) and a VP9/AV1 + Opus WebM candidate proxy. Done when: benchmark doc Â§9 has a measured table
   (replacing the prediction) and row 9 of the matrix is updated.
3. Item 39: audio-engine headroom while previewing. Harness check (planning/app/checks/codec-headroom.mjs, run via
   planning/hw.ps1 check, isolated MONTAGE_USER_DATA, fixture copied to %TEMP%) in QUIET mode: play the same 60 s
   timeline with (a) long-GOP H.264 originals/proxies, (b) a UT Video proxy, (c) a DNxHR proxy, and record the existing
   RT metrics (callback load / xruns from the audio service) and renderer frame drops. Proxy codecs are switched only
   inside the test (no product change). Done when: table in the benchmark doc with the quiet-mode note; QUIET moved to
   planning/_to_delete/ (or listed under "Manager: delete" if the move is refused).
4. Alpha matrix: 3514ec measured Chromium drawing VP9 yuva420p alpha proxies with BT.601 while opaque HD proxies use
   BT.709. Compare a preview frame (alpha clip over a background) against the exported frame of the same project.
   Done when: the difference is measured and either "no visible shift (< N)" or a FIX task is proposed in
   planning/replan/proposed-tasks/ (tagging the proxy BT.709 is the likely fix; do not change proxies here).
5. Editor imports (optional, only if the session has desktop control): DNxHR MOV/MXF, CineForm, FFV1, EXR/DPX in
   DaVinci Resolve and Adobe Media Encoder 2024. Otherwise keep "could not automate". Done when: report written,
   matrix + recommendation updated if anything changed, Result done.

# Manager decisions (made by claude-opus in 3514ec)
- codec-bench `--direct` / `--sink null` / `--size` / `--keep` and `npm run codec:interop` exist; reuse them.
- Never point `--electron` at the installed app; the interop script refuses `Programs\Montage Maker`.
- VLC colour numbers are its snapshot conversion (BT.601 for everything), not what VLC shows; do not report them as
  VLC display errors.
- Downloading Electron's own ffmpeg zip into %TEMP% for a test is not a software install; never put it into
  node_modules or dist.
- No preview-proxy codec change in this task; any change is a proposed build task for the manager.
