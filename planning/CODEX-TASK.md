## STATE (updated 2026-11-21 by Claude)
Last commit: (checkpoint 1 commit below) FIX-QA-1.6.24-gates cp1 health split
Done: cp1 (health:check OK; typecheck OK; render/hub tests pass)
Next action: cp2 qa:ui diffs: read planning/reports/qa-ui-1.6.23.md, find cause of Home/Command Search/Settings/Profile diffs.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Id: FIX-QA-1.6.24-gates
Release: 1.6.24
Lane: A
Model: sonnet
Agents: claude
Size: medium
Depends: QA-1.6.24
Owns: src/main/render.ts (prepareSegments only, behaviour-preserving split); src/renderer/src/App.tsx (appShellPages only); test/ui/baselines (only rows with a stated cause); planning/reports/FIX-QA-1.6.24-gates.md; planning/reports/QA-1.6.24b.md
Must-not-touch: stable checkout/data; scripts/health/baseline.json (no --update); encryption/protected-media/recovery tests
Tests: npm run typecheck; npm run health:check; relevant render/appShell tests; full npm test before last commit; npm run qa:ui (pr matrix, background + node planning/app/wait-qa-ui.mjs)
Patent: none

# Goal
Clear the two QA-1.6.24 gate failures, then re-run QA as new Id QA-1.6.24b.

# Checkpoints
1. health:check: split `src/main/render.ts::prepareSegments` (42) and `src/renderer/src/App.tsx::appShellPages` (41) below 40 without behaviour change. Done when `npm run health:check` prints no FAIL and the render/app-shell tests pass. Do not edit the baseline.
2. qa:ui: open planning/reports/qa-ui-1.6.23.md; find the cause of the Home / Command Search dialog / Settings / Profile 1366x768 diffs (24 high, 6 medium 1920x1080). If a deliberate signed UI change, refresh only those rows then `node planning/app/restore-baselines.mjs`; if a regression, fix the code. Never refresh unexplained diffs. Done when the PR matrix has 0 blocking.
3. Documents harness: add a Documents entry to the qa:ui matrix if a flag/command exists in this build (report currently says "not present"); otherwise record why in the report. Run one real Documents open/edit/annotate/recover check against a temp MONTAGE_USER_DATA copy.
4. Write QA-1.6.24b report with real output; Result done only with no critical/high open; then set CODEX-TASK Status and log line.

# Manager decisions
- Baseline for health is not updated; the code is refactored instead.
- Documents has no regression evidence of its own; the failures are in non-Documents areas.
