# Task
Status: done
Model: sonnet
Agents: claude,cursor
Id: QA-1.6.12
Release: 1.6.12
Lane: A
Size: large
Depends: FIX-QA-1.6.12; REVIEW-1.6.12b-fixes
Owns: planning/reports/QA-1.6.12.md; docs/benchmarks/; docs/FLAKY.md if needed
Must-not-touch: unrelated features; stable install
Patent: none known
Tests: typecheck; full npm test; build; build:native; test:native; health:check; qa:ui pr; qa:ui nightly themes matrix; packaged key-vault check; Scarlett soaks if HW available
Placed-from: FIX-QA-1.6.12 (cursor) re-queue after blocking token lint + settings/profile/browser baselines
Cursor-suitable: no

# Goal
Clean re-run of the 1.6.12 QA gate after FIX-QA-1.6.12 closed design-token lint and refreshed deliberate settings/profile/browser baselines.

## Checkpoints
1. Run all runnable gates; quote counts. Include `--matrix=nightly` and packaged key-vault (QA-1.6.12 requirement).
2. health:check: if still failing on the listed intentional cycles/complexity, only `--update` after manager review recorded in the report (see planning/reports/FIX-QA-1.6.12.md).
3. browser real-clicks: ENVIRONMENT-BLOCKED for private drafts; must pass before any public release. Failure mode documented: `bookmarkMenus.onBar === false` (not a false aggregate).
4. Result: done only with no critical/high open.

## Manager decisions
- health `--update` pending manager review of FIX-QA-1.6.12 cp3 list.
- browser real-clicks ENVIRONMENT-BLOCKED for private drafts.

## Manager note 2026-11-17 09:00
Final QA re-run after FIX-QA-1.6.12, REVIEW-1.6.12b/full fixes and FIX-QA-1.6.12-nightly-baselines (50c8ccd5d). Re-run pr + nightly
qa:ui, full npm test, health:check. Browser real OS clicks stay ENVIRONMENT-BLOCKED (Bitdefender) and are allowed for private drafts
(CURRENT-RULES Â§8). If nothing else blocks, set planning/reports/QA-1.6.12.md Result: done (drafts) with that exception listed.
