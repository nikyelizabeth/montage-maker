## STATE (updated 2026-11-11T13:15Z by claude-opus)
Last commit: 521d7c2c RESEARCH-codec-sources-noprop-dll-scarlett: item 39 on the real Scarlett ... partial (Claude)
Done: CP1 real-device part (NOT quiet), CP4 report; CP1 QUIET repeat, CP2, CP3 blocked -> 3514ec3c
Next action: none in this task; follow-up planning/queue/3514ec3c-RESEARCH-codec-sources-noprop-dll-quiet-scarlett.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: RESEARCH-codec-sources-noprop-dll-scarlett
Release: 1.6.11
Lane: A
Size: medium
Depends: RESEARCH-codec-sources-noprop-dll-quiet-headroom
Owns: docs/legal/CODEC-ALTERNATIVES.md, docs/benchmarks/codec-alternatives-1.6.10.md, docs/legal/LEGAL-REVIEW-PACKET.md (section 6.3 only), planning/app/checks/codec-bench.mjs, planning/app/checks/codec-interop*.mjs, planning/app/checks/codec-headroom*.mjs, planning/reports
Must-not-touch: export defaults, preview proxy codecs, shipped binaries, the FFmpeg build, node_modules/electron (use an isolated copy), the installed app, audio drivers/firmware/device settings, purchases, publishing, sending any email

# Goal
The rest of 3514ec3 (report planning/reports/RESEARCH-codec-sources-noprop-dll-quiet-headroom.md). Three items have been
blocked in three agent sessions in a row because agent sessions have **no web access** (no fetch tool, `curl` refused) and
**cannot run `powershell -File planning/hw.ps1`** nor remove planning/QUIET. Before starting, check whether this session can
do any of them; if none, write `Result: blocked` naming the refused commands and list the owner/manager actions below under
"Needs owner/manager" in the report. Do not repeat the null-clock runs (done, benchmark doc Â§8c-2).

# Checkpoints
1. Scarlett headroom (item 39, final). Run in QUIET mode with the hardware lock, as the runner/manager or a session allowed to:
   `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codec-headroom.mjs --seconds 60 --song 8 --real-device Focusrite --tag headroom-song8-60s-scarlett-quiet`
   (and `--song 32 ... --tag headroom-song32-60s-scarlett-quiet`). Identify the Scarlett Solo 3rd gen generation + driver
   version first; never change device settings. Done when benchmark doc Â§8c-2 has a quiet Scarlett table (meta `quiet: true`,
   `clock: real device ...`) and QUIET is moved to planning/_to_delete/ (or listed under "Manager: delete").
2. Primary sources (CODEC-ALTERNATIVES.md Â§7): quote + URL + fetch date for every *(unverified)* marker, or "could not
   verify: <why>". Patent-expiry dates say "unverified until counsel confirms". Done when no marker is left with only
   "no web access". Alternative without web access: the owner saves the pages (PDF/HTML) under %TEMP%\mm-codec-sources\.
3. No-proprietary Chromium: `ffmpeg-v45.2.3-win32-x64.zip` from the Electron v45.2.3 GitHub release into an empty %TEMP%
   folder (sha256 recorded; or the owner places it there), isolated copy of node_modules/electron/dist in
   %TEMP%\mm-electron-noprop\ with only ffmpeg.dll replaced, then
   `npm run codec:interop -- --dir <dir> --make-extra --no-vlc --electron %TEMP%\mm-electron-noprop\electron.exe --tag electron45-noprop`
   with rows for the app's x264 .mp4 / AAC .m4a / VP9 alpha .webm proxies (proxies.ts make() args) and a VP9/AV1 + Opus WebM
   candidate. Done when benchmark doc Â§9 has a measured table and matrix row 9 is updated.
4. Report, matrix + recommendation updated if anything changed.

# Manager decisions (made by claude-opus in 3514ec2/3514ec3)
- `codec:interop --headroom` now takes `--song <tracks>` (default 8; 0 = empty graph) and `--real-device/--real-backend/--real-buffer`;
  reuse it, no new package.json script.
- The null-clock loaded-song result is recorded (Â§8c-2: 8 and 32 tracks, 0 overruns/late/xruns, worst peak 7% of budget,
  not quiet, indicative). Only the Scarlett/QUIET run is missing for item 39.
- Never create planning/QUIET unless it can be moved to planning/_to_delete/ in the same session; never open the Scarlett
  while another lane holds planning/HW-LOCK.
- CP4 (alpha matrix) is closed; UT Video / DNxHR stay decode-cost rows only; never point `--electron` at the installed app.
