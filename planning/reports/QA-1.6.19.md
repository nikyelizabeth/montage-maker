# QA-1.6.19 (Shared colour slice release gate)

Agent: claude
Result: partial (checkpoint 1 run; checkpoint 2 blocked by a missing Electron binary; checkpoint 3 not started; blocking findings open)

## Checkpoint 1: automated suites (develop @ 9af132048, this worktree)

| Command | Result |
|---|---|
| `npm run typecheck` | clean |
| `npm test` | tests 6402, pass 6392, fail 0, cancelled 0, skipped 10 |
| `npm run build` | OK (electron-vite, only the 2 existing INEFFECTIVE_DYNAMIC_IMPORT warnings) |
| `npm run build:native` | OK (all targets linked) |
| `npm run test:native` | FAIL: `native plugin host: real child process hosts the stub VST3` (see F2) |
| `npm run health:check` | FAIL: 6 new serious regressions (see F1) |
| `npm run audit:release` | OK: 0 production advisories, no npm ffmpeg in packaged tree |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing (warn-only profile; many "missing" are pre-existing, no fresh soak/export run) |
| `npm run journeys` | J1 5 passing / 5 possible / 8 total, no stage regressed; Music Video reference production 58/58 checks. BUT 3 sub-checks (daw-d18-journey, j1-stage4-footage, combined-e2e-journey) logged "app not ready" (same cause as F3), so journey evidence is partly stale. |
| `npm run qa:ui` (PR matrix) | FAIL pass 4, fail 12, untested 5: every failure is `spawn ...\montage-maker\node_modules\electron\dist\electron.exe ENOENT` (F3). Report: planning/reports/qa-ui-1.6.18.md. Not a product signal. |

## Findings (ranked)

- **F1 HIGH (gate)** health:check, new serious regressions vs baseline:
  - NEW dependency cycle `src/shared/colour/clipGrade.ts` <-> `src/shared/colour/lookPaste.ts` (colour slice, this release's own code).
  - NEW high-complexity: `src/main/models/download.ts::downloadOnce` = 58 (AE-download, lane B/1.6.20 work on develop), `src/renderer/src/App.tsx::appShellShellDialogs` = 44, `components/PreviewPlayer.tsx::ProgramMonitor` = 40, `preview/engine.ts::paintShot` = 40; `App.tsx::App` grew 49 -> 50.
  - Fix: break the colour cycle (move shared types/helpers to a third module), reduce complexity or, with review, update baseline. Queued as 0600z2.
- **F2 MEDIUM-HIGH (flaky, plugin host, not colour code)** `test/native/pluginHostNative.test.ts`: two runs, two different failures, so it is flaky not deterministic. Run 1 (inside test:native): `plugin editor relay: event closed/stopped (confirmed by the host)` (plugin_host_test.cpp:415). Run 2 (alone): `restarted host got the state in onReady` + `restarted host runs at the restored gain 0.25` (plugin_host_test.cpp:223,225). It is a security/data-integrity-adjacent test: not quarantined; recorded in docs/FLAKY.md; fix queued in 0600z2.
- **F3 BLOCKER for checkpoint 2 (environment)** `node_modules/electron/dist` is absent in this worktree (package dir has only install.js etc.; the harness fallback `..\montage-maker\node_modules\electron\dist` is the stable main checkout and also missing/not to be used). Probably the PQ-8 electron 45.4.1 refresh did not run the binary download. `npm rebuild electron` was refused in this unattended session, so I did not retry or work around it. Needs: run `npm rebuild electron` (or electron's install.js) once in this worktree, then re-run journeys + qa:ui.
- Colour in-app items NOT tested (no app could start): colour inspector, LUT import/export, lens, HEIC label, RAW, preview/export parity, protected-profile LUT/RAW encrypted derivatives, 100-200% scales and all themes on colour surfaces, keyboard-only walk. Unit coverage for these ran inside `npm test` (all pass).

## Not done
- Checkpoint 2 in-app and screenshots; checkpoint 3 qa-engineer review (to be done after fixes, at the end of the stage).

## Follow-ups
- planning/queue/0600z2-FIX-QA-1.6.19.md (F1, F2, F3 prerequisite)
- planning/queue/0600z2b-QA-1.6.19b.md (QA re-run, must be `done` before PREP-1.6.19)
- PREP-1.6.19 / R-release-1.6.19 must not run until the re-run is `done` (they depend on QA-1.6.19: this one stays `partial`).

## Deviations
- journeys.mjs rewrote docs/journeys/results/1.6.16.* and health:check touched docs/HEALTH.md; these were already dirty on entry and are not committed.
- CODEX-LOG.md working copy is truncated/dirty (see earlier entries); the log line is in this report, not committed.
