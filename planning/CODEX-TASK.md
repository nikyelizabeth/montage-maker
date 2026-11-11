## STATE (updated 2026-11-11T12:58 by claude-opus)
Last commit: 6eac61c1 (this session's commit follows: 3514ec3 cp3 loaded-song headroom + report)
Done: CP3 loaded-song part (null clock, not quiet), CP4 report; CP1/CP2 blocked (no web access), Scarlett/QUIET run not possible in agent session
Next action: none here; remainder in planning/queue/3514ec3b-RESEARCH-codec-sources-noprop-dll-scarlett.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: RESEARCH-codec-sources-noprop-dll-quiet-headroom
Release: 1.6.11
Lane: A
Size: medium
Depends: RESEARCH-codec-sources-noprop-dll-headroom
Owns: docs/legal/CODEC-ALTERNATIVES.md, docs/benchmarks/codec-alternatives-1.6.10.md, docs/legal/LEGAL-REVIEW-PACKET.md (section 6.3 only), planning/app/checks/codec-bench.mjs, planning/app/checks/codec-interop*.mjs, planning/app/checks/codec-headroom*.mjs, planning/reports
Must-not-touch: export defaults, preview proxy codecs, shipped binaries, the FFmpeg build, node_modules/electron (use an isolated copy), the installed app, purchases, publishing, sending any email

# Goal
The rest of 3514ec2 (report planning/reports/RESEARCH-codec-sources-noprop-dll-headroom.md). CP1 and CP2 need **web
access**; if this session has none either, write "blocked: no web access" for them and do CP3 only. Research + evidence only.

# Checkpoints
1. Primary sources: fetch every page in CODEC-ALTERNATIVES.md Â§7 and replace each *(unverified)* marker with a short quote
   + URL + fetch date, or "could not verify: <why>". Patent-expiry dates always say "unverified until counsel confirms".
   Done when: no *(unverified)* marker remains without a quote or a reason other than "no web access".
2. No-proprietary Chromium: download `ffmpeg-v45.2.3-win32-x64.zip` from the Electron v45.2.3 GitHub release into its own
   empty `%TEMP%` folder (record sha256), copy `node_modules/electron/dist` to `%TEMP%\mm-electron-noprop\`, replace only
   its `ffmpeg.dll`, then run the commands of benchmark doc Â§8 with
   `npm run codec:interop -- --dir <dir> --make-extra --no-vlc --electron %TEMP%\mm-electron-noprop\electron.exe --tag electron45-noprop`.
   Add rows for the app's proxies (x264 `.mp4`, AAC `.m4a`, VP9 alpha `.webm`, all made with the proxies.ts make() args, see
   codec-interop-alpha.mjs / codec-headroom.mjs for the exact args) and a VP9/AV1 + Opus WebM candidate proxy.
   Done when: benchmark doc Â§9 has a measured table and matrix row 9 is updated.
3. Item 39 properly: extend `codec-headroom.mjs` (run: `npm run codec:interop -- --headroom`) to load a real song into the
   engine (as combined-e2e-journey does, fixture copied to %TEMP%) and open the Scarlett Solo 3rd gen (WASAPI) instead of
   the null clock; run in QUIET mode via planning/hw.ps1 only if this session may run it, else note why. Done when: Â§8c has a
   quiet, loaded-engine table, and QUIET moved to planning/_to_delete/ (or listed under "Manager: delete").
4. Report, matrix + recommendation updated if anything changed; Result done.

# Manager decisions (made by claude-opus in 3514ec2)
- `codec:interop --alpha-matrix` and `--headroom` exist (dispatch in codec-interop.mjs); reuse them, no new package.json script.
- The alpha VP9 proxy is correct (measured 0.99 vs truth); the colour issue is untagged SDR x264 output from RGB, proposed as
  planning/replan/proposed-tasks/FIX-sdr-colour-matrix-rgb-sources.md. Do not re-open CP4.
- UT Video / DNxHR cannot be preview proxies in today's renderer (Chromium plays neither); measure their decode cost beside
  the engine, do not build a frame-server preview here.
- Never create planning/QUIET unless you can also move it to planning/_to_delete/ in the same session (a stale QUIET stalls
  lanes B and C); a not-quiet run is labelled "indicative".
- Never point `--electron` at the installed app; the zip goes to %TEMP%, never into node_modules or dist.
