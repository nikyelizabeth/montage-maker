# Task

Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Id: QA-1.6.18
Release: 1.6.18
Lane: A
Size: large
Depends: REVIEW-1.6.18, FIX-REVIEW-1.6.18-ml
Owns: planning/reports/QA-1.6.18.md, docs/FLAKY.md, fixes only via new numbered tasks
Must-not-touch: stable checkout/data, runner files
Tests: npm run typecheck; npm test; npm run build; npm run build:native; npm run test:native; npm run health:check; npm run audit:release; npm run bench:budgets; npm run journeys; npm run qa:ui (PR matrix per CURRENT-RULES); nightly matrix tracked
Patent: none known
Common: COMMON.md

## Goal
Release gate for AI foundation slice. `Result: done` only with no critical/high open. Extra: provider settings + smart search + analysis-cache paths; two profiles incl. protected (vectors/search stay encrypted); no network without opt-in; rawKeyBan green; 100/125/150/200% and all themes on AI settings / search surfaces; keyboard-only walk; journeys no regression. qa-engineer at end of whole stage (Sonnet).

## Checkpoints
1. Automated suites + health + audit + budgets; quote counts. Done when table is in the report.
2. In-app: journeys, qa:ui PR matrix (wait helper), protected-profile AI/search checks. Done when screenshots Read and findings ranked.
3. qa-engineer review; fix tasks before prep if needed. Done when `Result: done`.
