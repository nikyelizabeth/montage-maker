## STATE (updated 2026-11-20 by claude)
Last commit: see git log (FIX-QA-1.6.19 cp3)
Done: cp1 (colour cycle broken); cp2 (extractions; health:check OK); cp3 (pluginHostNative: waits on process/events, editor close bound 500->2000 ms; 5/5 green; FLAKY.md updated)
Next action: cp4 only: node_modules/electron/dist/electron.exe missing; `npm rebuild electron` refused 3x in this unattended mode; needs a permitted rebuild, then `npm run journeys` must not log "app not ready". Report written (planning/reports/FIX-QA-1.6.19.md); full npm test (6400/6410 pass, 0 fail) + build done.
Failing: none (cp4 blocked by refused command)
Files in progress (uncommitted): none of mine (CODEX-TASK.md STATE only)

# Task

Status: ready
Model: sonnet
Agents: claude-opus,claude,cursor
Id: FIX-QA-1.6.19
Release: 1.6.19
Lane: A
Size: medium
Depends: QA-1.6.19
Owns: src/shared/colour/clipGrade.ts, src/shared/colour/lookPaste.ts, new src/shared/colour helper module, scripts/health baseline only after review, native/audio-service/test/plugin_host_test.cpp, native/audio-service/src (plugin host restart/editor-close timing only), docs/FLAKY.md, planning/reports/FIX-QA-1.6.19.md
Must-not-touch: stable checkout/data, runner files, encryption/keys code
Tests: npm run typecheck; npm test; npm run health:check; npm run test:native (pluginHostNative 5 runs in a row)
Patent: none known

## Goal
Clear the blocking findings of planning/reports/QA-1.6.19.md.

## Checkpoints
1. Break the clipGrade <-> lookPaste dependency cycle (shared types/helpers into a third module); no behaviour change. Done when `npm run health:check` shows no cycle regression and colour tests pass.
2. Health complexity regressions: `App::appShellShellDialogs` 44, `ProgramMonitor` 40, `paintShot` 40, `App` 49->50 reduced by extraction (no behaviour change). `models/download.ts::downloadOnce` (58) is lane B / 1.6.20 AE-download code: check whether develop's version is the lane-b one; if so extract there too or log it for that owner. Done when health:check passes; never update the baseline just to pass without recording why.
3. Flaky `pluginHostNative` (editor relay close event; restart state in onReady): find the timing root cause (waits on host event, not sleeps), fix, 5 consecutive green runs. Never quarantine. Done when 5/5 pass; docs/FLAKY.md row updated.
4. Electron binary: ensure `node_modules/electron/dist/electron.exe` exists in this worktree (`npm rebuild electron`, public registry/GitHub download, allowed by owner package rule); then `npm run journeys` must not log "app not ready". Done when a harness check starts the app.

## Manager decisions
- Nothing here needs the owner. Complexity fixes are extractions only.
