## STATE (updated 2026-11-20 by Claude)
Last commit: (this commit) QA-1.6.18c cp1: provider-settings check enables online AI via billing confirm
Done: cp1 (hw.ps1 check provider-settings.mjs: all PASS, pass:true)
Next action: cp2 protected-profile AI/search tests, then cp3 screenshots + qa:ui PR matrix, cp4 qa-engineer, report planning/reports/QA-1.6.18c.md
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Agents: claude-opus,claude,cursor
Id: QA-1.6.18c
Release: 1.6.18
Lane: A
Size: large
Depends: QA-1.6.18b (checkpoint 2 done: typecheck, npm test 6349/0, build, sf4-search and cx1-search pass)
Owns: planning/app/checks/provider-settings.mjs, planning/reports/QA-1.6.18c.md, docs/FLAKY.md
Must-not-touch: stable checkout/data, runner files, src (report app defects as new tasks)
Tests: npm run typecheck; hw.ps1 check provider-settings.mjs; qa:ui PR matrix
Patent: none known
Common: COMMON.md

## Goal
Finish QA-1.6.18b (see planning/reports/QA-1.6.18b.md). `Result: done` only with no critical/high open.

## Checkpoints
1. Fix `planning/app/checks/provider-settings.mjs`: provider controls are hidden in local-only mode (OnlineAssistantSettings.tsx `!cloudSendHidden`). Enable "Use online AI" through the billing confirm in the check (isolated MONTAGE_USER_DATA), then assert Provider select, privacy notice, key field, Test connection, Refresh models, Remove provider. Also assert they are hidden before enabling. Done when `hw.ps1 check provider-settings.mjs` prints no FAIL (quote output).
2. Protected-profile AI/search: vectors/search encrypted, nothing in the shared cache, no network without opt-in (existing tests or a harness check). Done when output is quoted.
3. AI settings + Search everything at 100/125/150/200% and all themes, keyboard-only walk; Read the screenshots; rank findings. Run `npm run qa:ui` PR matrix with run_in_background and wait via `node planning/app/wait-qa-ui.mjs <ISO start>` (CURRENT-RULES).
4. qa-engineer review (Sonnet). Done when `Result: done`.

## Manager decisions already made
- Local-only hiding of provider controls is the intended privacy-safe default; the check was stale, not the app.
- Native plugin_host/CLAP editor flakes are logged in docs/FLAKY.md and are not blockers when each passes alone.
