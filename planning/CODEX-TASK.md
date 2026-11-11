## STATE (updated 2026-11-11 by claude-opus)
Last commit: 5d163cfb RESEARCH-codec-sources-noprop-dll-scarlett: STATE + log sha (Claude)
Done: precondition check (all unmet) -> Result: blocked; report planning/reports/RESEARCH-codec-sources-noprop-dll-quiet-scarlett.md
Next action: manager re-queues once QUIET exists, or the owner places %TEMP%\mm-codec-sources\ / ffmpeg-v45.2.3-win32-x64.zip, or web access exists
Failing: none (Bash curl / git mv / ls refused in dont-ask mode)
Files in progress (uncommitted): none

# Task

Status: blocked
Model: opus
Agents: claude-opus
Id: RESEARCH-codec-sources-noprop-dll-quiet-scarlett
Release: 1.6.11
Lane: A
Size: small
Depends: RESEARCH-codec-sources-noprop-dll-scarlett
Owns: docs/legal/CODEC-ALTERNATIVES.md, docs/benchmarks/codec-alternatives-1.6.10.md, docs/legal/LEGAL-REVIEW-PACKET.md (section 6.3 only), planning/app/checks/codec-bench.mjs, planning/app/checks/codec-interop*.mjs, planning/app/checks/codec-headroom*.mjs, planning/reports
Must-not-touch: export defaults, preview proxy codecs, shipped binaries, the FFmpeg build, node_modules/electron (use an isolated copy), the installed app, audio drivers/firmware/device settings, purchases, publishing, sending any email

# Goal
The rest of 3514ec3b (report planning/reports/RESEARCH-codec-sources-noprop-dll-scarlett.md). The real-device Scarlett run is
DONE (benchmark doc Â§8c-3, NOT quiet). What is left needs either a QUIET window, web access, or files the owner places.
Before starting, check: does planning/QUIET exist / can this session move files (`mv`)? is there a fetch tool or does `curl`
work? are `%TEMP%\mm-codec-sources\` or `ffmpeg-v45.2.3-win32-x64.zip` present? If none, write `Result: blocked` naming the
refused commands and the owner/manager actions; do not re-run the not-quiet Scarlett or null-clock runs.

# Checkpoints
1. QUIET Scarlett repeat (item 39, final). Only if QUIET exists (created by the manager/runner) or this session can move it
   away afterwards. Re-identify device + driver (`hw.ps1 devices`; expect Scarlett Solo USB PID 8211, driver 4.65.5.658), then
   `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codec-headroom.mjs --seconds 60 --song 8 --real-device Focusrite --tag headroom-song8-60s-scarlett-quiet`
   and `--song 32 ... --tag headroom-song32-60s-scarlett-quiet`. Done when benchmark doc Â§8c-3 has a quiet table (meta
   `quiet: true`) and QUIET is moved to planning/_to_delete/ (or listed under "Manager: delete" if the manager created it).
2. Primary sources (CODEC-ALTERNATIVES.md Â§7): quote + URL + fetch date for every *(unverified)* marker, or "could not
   verify: <why>". Patent-expiry dates say "unverified until counsel confirms". Done when no marker is left with only
   "no web access".
3. No-proprietary Chromium: `ffmpeg-v45.2.3-win32-x64.zip` (Electron v45.2.3 GitHub release; sha256 recorded) into an empty
   %TEMP% folder, isolated copy of node_modules/electron/dist in %TEMP%\mm-electron-noprop\ with only ffmpeg.dll replaced, then
   `npm run codec:interop -- --dir <dir> --make-extra --no-vlc --electron %TEMP%\mm-electron-noprop\electron.exe --tag electron45-noprop`.
   Done when benchmark doc Â§9 has a measured table and matrix row 9 is updated.
4. Report, matrix + recommendation updated if anything changed.

# Manager decisions (made by claude-opus in 3514ec2/3514ec3/3514ec3b)
- Reuse `codec:interop --headroom` / codec-headroom.mjs (`--song`, `--real-device`); no new package.json script.
- Real-device Scarlett result recorded (Â§8c-3: WASAPI shared 48 kHz 512 frames, 8 + 32 tracks, 0 overruns/late/missing/xruns,
  worst peak 2.2%, NOT quiet). The 32-track "none" cpuPeak 0 cell is reported as "not measured".
- Agent sessions in 3514ec3b could run `hw.ps1 devices|check` but not `mv`/`git mv`/`Move-Item`, nor `curl`. Never create
  planning/QUIET unless it can be moved away in the same session; never open the Scarlett while another lane holds HW-LOCK
  (hw.ps1 waits for the lock).
- Do not route around a refused network command with a self-written download script.
- CP4 (alpha matrix) closed; UT Video / DNxHR stay decode-cost rows only; never point `--electron` at the installed app.
