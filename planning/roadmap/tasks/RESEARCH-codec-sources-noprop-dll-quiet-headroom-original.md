# Original task text: RESEARCH-codec-sources-noprop-dll-quiet-headroom (3514ec3), saved before the split to 3514ec3b

Status: ready / Model: opus / Agents: claude-opus / Release: 1.6.11 / Lane: A / Size: medium
Depends: RESEARCH-codec-sources-noprop-dll-headroom
Owns: docs/legal/CODEC-ALTERNATIVES.md, docs/benchmarks/codec-alternatives-1.6.10.md, docs/legal/LEGAL-REVIEW-PACKET.md (section 6.3 only), planning/app/checks/codec-bench.mjs, planning/app/checks/codec-interop*.mjs, planning/app/checks/codec-headroom*.mjs, planning/reports
Must-not-touch: export defaults, preview proxy codecs, shipped binaries, the FFmpeg build, node_modules/electron (use an isolated copy), the installed app, purchases, publishing, sending any email

Goal: the rest of 3514ec2. CP1 and CP2 need web access; if none, write "blocked: no web access" and do CP3 only.

1. Primary sources: fetch every page in CODEC-ALTERNATIVES.md §7, replace each *(unverified)* marker with quote + URL + fetch
   date or "could not verify: <why>". Patent-expiry dates say "unverified until counsel confirms".
2. No-proprietary Chromium: download ffmpeg-v45.2.3-win32-x64.zip (Electron v45.2.3 release) into an empty %TEMP% folder
   (sha256), copy node_modules/electron/dist to %TEMP%\mm-electron-noprop\, replace only ffmpeg.dll, run benchmark doc §8
   commands with `npm run codec:interop -- --dir <dir> --make-extra --no-vlc --electron %TEMP%\mm-electron-noprop\electron.exe --tag electron45-noprop`,
   plus rows for the app's proxies (x264 .mp4, AAC .m4a, VP9 alpha .webm, proxies.ts make() args) and a VP9/AV1 + Opus WebM
   candidate proxy. Done when §9 has a measured table and matrix row 9 is updated.
3. Item 39 properly: codec-headroom.mjs loads a real song and opens the Scarlett Solo 3rd gen (WASAPI) instead of the null
   clock; QUIET via planning/hw.ps1 if allowed, else note why. Done when §8c has a quiet, loaded-engine table and QUIET moved.
4. Report, matrix + recommendation updated if anything changed; Result done.

Manager decisions: reuse `codec:interop --alpha-matrix` / `--headroom`; do not re-open CP4; UT Video / DNxHR are decode-cost
rows only; never create planning/QUIET unless it can be moved away in the same session; never point --electron at the
installed app; the zip goes to %TEMP%.
