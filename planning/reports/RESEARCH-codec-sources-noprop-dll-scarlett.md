# RESEARCH-codec-sources-noprop-dll-scarlett (3514ec3b)

Agent: claude-opus
Date: 2026-11-11
Result: partial (CP1 real-device Scarlett runs done, NOT quiet; QUIET repeat, CP2 sources and CP3 no-prop DLL still blocked. Follow-up: planning/queue/3514ec3c-RESEARCH-codec-sources-noprop-dll-quiet-scarlett.md)

Journey status: no journey changed. Research only: no product code, export defaults, proxy codecs, binaries, FFmpeg build,
drivers or device settings touched.

## Session capability check (what is new)
| Action | Result |
|---|---|
| `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 devices` / `check ...` | **allowed** (new vs 3514ec3) |
| `curl -sI https://github.com/electron/electron/releases/tag/v45.2.3` | refused (dontAsk) |
| `mv`, `git mv -f`, `powershell -NoProfile -Command Move-Item` (3 attempts, scratch file in planning/_to_delete) | all refused |
| `%TEMP%\mm-codec-sources\`, `%TEMP%\mm-electron-noprop\`, `ffmpeg-v45*` in Downloads | not present (Glob) |

## Checkpoints
| CP | Status | Evidence |
|---|---|---|
| 1 Scarlett headroom | **real device measured, NOT quiet** (8 + 32 tracks, 4 cases, 60 s each, all exit 0). QUIET not created: the agent cannot move it away afterwards (manager rule) | benchmark doc §8c-3; planning/reports/codec-headroom-song{8,32}-60s-scarlett-notquiet.{md,json} |
| 2 Primary sources | blocked: no web access, owner pages not placed | CODEC-ALTERNATIVES.md §7 unchanged |
| 3 No-prop Chromium | blocked: zip cannot be downloaded, not placed | benchmark doc §9 unchanged |
| 4 Report / matrix | done; no ranking or recommendation change | this file, CODEC-ALTERNATIVES.md 3514ec3b note |

## Device identification (read-only, `hw.ps1 devices`, 2026-11-11 04:55 PT)
"Scarlett Solo USB", `USB\VID_1235&PID_8211` (0x8211 = Solo 3rd gen), driver provider Focusrite Audio Engineering, driver
version **4.65.5.658**, date 2020-06-01, status OK; "Focusrite USB ASIO" registered (not used). Endpoint opened:
"Speakers (Focusrite Usb Audio)", WASAPI shared, 48 kHz, 512-frame request. No setting changed.

## Measurements (real output, i9-10900K 20 threads, real Scarlett clock, NOT quiet — lane B held HW-LOCK just before)
Commands: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codec-headroom.mjs --seconds 60 --song 8 --real-device Focusrite --tag headroom-song8-60s-scarlett-notquiet` (and `--song 32 ... --tag headroom-song32-60s-scarlett-notquiet`).
Every case: `open: true`, sync `{"ok":true,"loaded":8|32,"missing":0,"failed":0}`.

| Song | Case | Played s | overruns | late | missing | xruns | cpuPeak | rAF gaps > 50 ms | `<video>` frames / dropped |
|---|---|---|---|---|---|---|---|---|---|
| 8 | none | 60.004 | 0 | 0 | 0 | 0 | 0.009 | 0 (14904) | - |
| 8 | h264-proxy | 60.013 | 0 | 0 | 0 | 0 | 0.0037 | 1 (14893) | 1867 / 0 |
| 8 | utvideo-dec | 59.976 | 0 | 0 | 0 | 0 | 0.0072 | 0 (14908) | - |
| 8 | dnxhr-dec | 60.031 | 0 | 0 | 0 | 0 | 0.0136 | 0 (14845) | - |
| 32 | none | 60.022 | 0 | 0 | 0 | 0 | 0 (not measured, see doc) | 0 (14906) | - |
| 32 | h264-proxy | 59.976 | 0 | 0 | 0 | 0 | 0.0149 | 1 (14897) | 1868 / 1 |
| 32 | utvideo-dec | 59.967 | 0 | 0 | 0 | 0 | 0.0184 | 0 (14906) | - |
| 32 | dnxhr-dec | 60.04 | 0 | 0 | 0 | 0 | 0.0217 | 0 (14906) | - |

Reading: on the real device the engine lost no block in any preview case (same as the null clock); worst callback peak 2.2%
of budget. Indicative until repeated in QUIET mode. The cpuPeak 0 cell (32 tracks, none) is unexplained and reported as
"not measured".

## Tests
No product source changed (docs + reports only), so typecheck / npm test were not required and not run. The check script
was unchanged and ran to completion twice (exit 0, output above).

## Codex decisions
- Ran the real-device check without QUIET (labelled NOT quiet) rather than skip it: it is the first real-clock evidence for
  item 39, uses shared mode (no device setting changes) and held HW-LOCK via hw.ps1.
- Did not create planning/QUIET: every move form was refused, so it could not be moved to planning/_to_delete/.
- Did not try other network routes (e.g. a node download script) after `curl` was refused: that would work around the
  session's network denial.

## Needs owner/manager (for 3514ec3c)
- QUIET repeat: create planning/QUIET, wait for planning/LANE-B-IDLE, run the two commands with tags
  `headroom-song{8,32}-60s-scarlett-quiet`, move QUIET to planning/_to_delete/. (Or allow agents `mv` of planning/QUIET.)
- Web access, or the owner placing `ffmpeg-v45.2.3-win32-x64.zip` and the §7 source pages under `%TEMP%\mm-codec-sources\`.

## Manager: delete
- planning/_to_delete/mvtest-claude.txt (scratch file from the move-permission test; already in _to_delete).

## Follow-ups
- planning/queue/3514ec3c-RESEARCH-codec-sources-noprop-dll-quiet-scarlett.md
- Original task text saved: planning/roadmap/tasks/RESEARCH-codec-sources-noprop-dll-scarlett-original.md
