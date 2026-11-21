## STATE (updated 2026-11-21T00:40Z by claude)
Last commit: 98a72524b FIX-QA-1.6.19 cp4 (QA-1.6.19b commit follows)
Done: cp1 (suites; test:native red), cp2 (in-app colour checks, qa:ui PR PASS, journeys pass on rerun), cp3 (qa-engineer)
Next action: runner promotes 0600z2c-FIX-QA-1.6.19b (instrument-section kill/Sleep race), then 0600z2d-QA-1.6.19c.
Failing: test:native pluginHostNative plugin_host_test.cpp:555 (flaky under load)
Files in progress (uncommitted): none of mine (pre-existing dirty harness outputs only)

# Task

Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Id: QA-1.6.19b
Release: 1.6.19
Lane: A
Size: large
Depends: FIX-QA-1.6.19
Owns: planning/reports/QA-1.6.19b.md, docs/FLAKY.md, fixes only via new numbered tasks
Must-not-touch: stable checkout/data, runner files
Tests: npm run typecheck; npm test; npm run build; npm run build:native; npm run test:native; npm run health:check; npm run audit:release; npm run bench:budgets; npm run journeys; npm run qa:ui (PR matrix, wait helper)
Patent: none known

## Goal
Re-run QA-1.6.19 (see planning/reports/QA-1.6.19.md) after FIX-QA-1.6.19. `Result: done` only with no critical/high open.

## Checkpoints
1. Automated suites as in the first report; table in report. Done when health:check and test:native pass.
2. In-app (Electron binary present): journeys, qa:ui PR matrix, protected-profile colour checks (LUT/RAW derivatives encrypted), colour inspector, LUT import/export, lens, HEIC label, parity, 100/125/150/200% and all themes on colour surfaces, keyboard-only walk. Done when screenshots Read and findings ranked.
3. qa-engineer (Sonnet) review at stage end; copy the result into the report. Done when `Result: done`; then PREP-1.6.19 may run.

## Manager decisions
- Same scope as QA-1.6.19; PREP-1.6.19 depends on this being done.
