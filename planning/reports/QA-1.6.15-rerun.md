# QA-1.6.15-rerun

Agent: cursor
Result: **done (drafts)**
Commit under test: `069032932`
Date: 2026-11-18

Canonical report: `planning/reports/QA-1.6.15.md` (Owns).

## Journey status
No new journey regressions; full npm test 6004 / 5994 pass / 0 fail / 10 skip after FIX-REVIEW-1.6.15-ml.

## What / why
Re-run of the 1.6.15 QA gate after FIX-QA-1.6.15-estimate-btn-a11y and FIX-REVIEW-1.6.15-ml.

## Dependencies

| Depend | Status | Evidence |
|--------|--------|----------|
| QA-1.6.15 | done (prior blocked) | sha `162a06ada` |
| FIX-QA-1.6.15-estimate-btn-a11y | done | sha `05c5f6103` |
| FIX-REVIEW-1.6.15-ml | done | sha `069032932`; report + CODEX-LOG |

## Gates (summary)
typecheck clean; health OK; audit 0; bench 0 fail; build + build:native ok; npm test 6004/5994/0 fail/10 skip; qa:ui pr 731/724/2/5 **blocking 0**; nightly 2873/2853/15/5 **blocking 0**; browser-clicks ENVIRONMENT-BLOCKED; test:native/Scarlett untested.

## Decisions
- Result **done (drafts)** — no critical/high; gallery mediums remain in existing hold task.
