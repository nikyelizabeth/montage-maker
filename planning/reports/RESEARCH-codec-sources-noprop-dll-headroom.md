# RESEARCH-codec-sources-noprop-dll-headroom (queue 3514ec2) — report

Agent: claude-opus
Date: 2026-11-11
Result: partial (CP4 done; CP3 measured but not quiet and with an empty engine graph; CP1 and CP2 blocked: no web access; CP5 could not automate. Follow-up: planning/queue/3514ec3-RESEARCH-codec-sources-noprop-dll-quiet-headroom.md)

Journey status: no journey stage changed. Research only: no product code, export default, proxy codec, binary or FFmpeg build was touched.

## Checkpoints
| CP | Status | Evidence |
|---|---|---|
| 1 Primary sources | **blocked: no web access.** No fetch/search tool in the session; `curl` was refused by the harness. | CODEC-ALTERNATIVES.md §6 status note; markers keep their reason |
| 2 No-prop ffmpeg.dll | **blocked: no web access** (zip not cached, cannot download) | benchmark doc §9 note; matrix row 9 keeps the prediction |
| 3 Item 39 headroom | **measured, indicative only**: not quiet (lanes B and C running), null clock, empty engine graph | benchmark doc §8c; planning/reports/codec-headroom-60s-notquiet.{md,json} |
| 4 Alpha matrix | **done**: measured; FIX proposed | benchmark doc §8b; planning/reports/codec-interop-alpha-matrix*.md; planning/replan/proposed-tasks/FIX-sdr-colour-matrix-rgb-sources.md |
| 5 Editor imports | could not automate (no desktop control) | unchanged from 3514ec |

## Key findings (measured)
- **The alpha VP9 proxy is correct** in preview: 0.99 mean abs diff (max 7) from the RGB truth. swscale writes BT.601 and Chromium draws untagged VP9-alpha as BT.601, so they cancel. The 3514ec worry was the wrong way round.
- **Untagged SDR x264 output from RGB is shifted in Chromium**: Chromium draws untagged H.264 as BT.709 while swscale wrote BT.601. Export of an alpha composite vs truth 7.56 (max 21); **preview vs export of the same frame 8.09 (max 21)**; second background 8.08 (max 22). The opaque x264 proxy of an RGB source (PNG/RGB video) is off by 8.36 (max 40). Converting with BT.709 and tagging BT.709 gives 0.51 (max 4). Tagging the alpha proxy BT.709 does not help (2.11 vs truth, 9.11 vs export).
- **Item 39 (indicative):** 60 s each, with no preview video, with an H.264 720p proxy looping in the app window, and with UT Video or DNxHR SQ 720p decoded by FFmpeg at realtime: 0 callbackOverruns, 0 lateCommands, 0 missingFrames, 0 xruns, cpuPeak ≤ 0.5% of the budget. Renderer: 1 rAF gap > 50 ms (75 ms) with the H.264 video, 2 of 1868 frames dropped.
- UT Video and DNxHR cannot be preview proxies in today's renderer (Chromium plays neither, 3514ec §8). Their rows measure only the cost of decoding them beside the engine.

## Commands (real output in the session)
- `npm run codec:interop -- --alpha-matrix --dir %TEMP%/mm-alpha-matrix` (twice; second after a text fix, same numbers): table in §8b
- `npm run codec:interop -- --alpha-matrix --dir %TEMP%/mm-alpha-matrix2 --bg 0xc08040 --tag alpha-matrix-bg-c08040`: same conclusions (its raw header still says "Method floor ~6"; the floor of this method is ~0.5, corrected in the script and doc)
- `npm run codec:interop -- --headroom --seconds 60 --tag headroom-60s-notquiet`: 4/4 cases ran, table in §8c
- typecheck / npm test / build: not run. No file under src/ or test/ changed (planning check scripts and docs only).

## Commits
- 02ba3d34 cp4 alpha matrix
- (final commit) cp3 headroom + report

## Deviations / decisions
- Codex decision: `planning/QUIET` was **not** created for CP3. Agents cannot move files, so it would stay behind and stall lanes B and C until the manager clears it. The run is labelled "not quiet, indicative".
- Codex decision: CP3 ran on the realtime null clock, not through planning/hw.ps1 (powershell -File is not allowed in agent sessions) and not on the Scarlett.
- New checks are run through `npm run codec:interop -- --alpha-matrix | --headroom` (dispatch in codec-interop.mjs), so package.json is not touched.
- CP4's FIX proposal tags/converts SDR output instead of the alpha proxy that the task suggested: measured, the alpha proxy is already correct.

## Not done / follow-ups
- planning/queue/3514ec3-RESEARCH-codec-sources-noprop-dll-quiet-headroom.md: CP1 sources and CP2 DLL swap (need web access), CP3 with a loaded song on the Scarlett in QUIET mode.
- Proposed build task for the manager: planning/replan/proposed-tasks/FIX-sdr-colour-matrix-rgb-sources.md.
- Pre-existing dirty paths on entry (not committed by this task): many planning/ files (CODEX-LOG-C.md, CODEX-TASK-C.md, CURRENT-RULES.md, app/checks/*, app/shots/*, ALERT-A-stray-thumbRefreshBus.md deleted, …), as listed in the session's initial git status.
