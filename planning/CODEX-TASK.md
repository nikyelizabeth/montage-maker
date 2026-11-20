## STATE (updated 2026-11-20T23:10Z by claude)
Last commit: 9af132048 FIX-REVIEW-1.6.19-ml (report commit follows)
Done: cp1 (suites run, table in planning/reports/QA-1.6.19.md)
Next action: run FIX-QA-1.6.19 (0600z2) then QA-1.6.19b (0600z2b); PREP-1.6.19 must wait for it.
Failing: health:check (6 new regressions incl. clipGrade/lookPaste cycle); test:native pluginHostNative flaky; harness/qa:ui/journeys blocked: node_modules/electron/dist missing (npm rebuild refused unattended)
Files in progress (uncommitted): none of mine

# Task

Status: blocked
Model: sonnet
Agents: claude-opus,claude,cursor
Id: QA-1.6.19
Release: 1.6.19
Lane: A
Size: large
Depends: REVIEW-1.6.19, FIX-REVIEW-1.6.19-ml
Owns: planning/reports/QA-1.6.19.md, docs/FLAKY.md, fixes only via new numbered tasks
Must-not-touch: stable checkout/data, runner files
Tests: npm run typecheck; npm test; npm run build; npm run build:native; npm run test:native; npm run health:check; npm run audit:release; npm run bench:budgets; npm run journeys; npm run qa:ui (PR matrix per CURRENT-RULES); nightly matrix tracked
Patent: none known
Common: COMMON.md

## Goal
Release gate for Shared colour slice. `Result: done` only with no critical/high open. Extra: colour inspector + LUT import/export + lens + HEIC label + RAW (if shipped); preview/export parity; two profiles incl. protected (LUT/RAW derivatives encrypted); 100/125/150/200% and all themes on colour surfaces; keyboard-only walk; journeys no regression. qa-engineer at end of whole stage (Sonnet).

## Checkpoints
1. Automated suites + health + audit + budgets; quote counts. Done when table is in the report.
2. In-app: journeys, qa:ui PR matrix (wait helper), protected-profile colour checks. Done when screenshots Read and findings ranked.
3. qa-engineer review; fix tasks before prep if needed. Done when `Result: done`.
