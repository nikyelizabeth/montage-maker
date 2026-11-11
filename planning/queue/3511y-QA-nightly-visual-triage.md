Status: queued
Model: sonnet
Id: 3511y-QA-nightly-visual-triage
Release: 1.6.10
Lane: A
Size: medium
Depends: none
Owns: planning/reports, docs/FLAKY.md
Must-not-touch: test/ui/baselines (no bulk refresh), security policy, native source
Tests: typecheck; `npm run qa:ui -- --matrix=nightly` rows named below only

## Context
Moved out of FIX-QA-1.6.9d (manager decision 2026-11-11 14:16): for 1.6.9 the nightly matrix is tracked, not a release gate. Its ~459 blocking rows are mostly stale theme baselines after the owner-requested UI work.

## Checkpoints
1. Render diffs for one row each of settings, player, convert, split in studio, hardware and gray themes. Done when a classification table (row | diff % | real regression vs stale baseline | evidence) exists in planning/reports/3511y.md.
2. Fix real regressions found (own change per regression, targeted tests). Done when each regression row passes in a re-shot.
3. Stale baselines: list them in the report and queue ONE separate reviewed refresh task; never bulk-refresh. Done when that task file exists.
4. Re-run music-mirage/light 1366x768@150 once; if it is the known 150% rounding area, record and accept. Done when result is in the report.

## Manager decisions
- Nightly stays tracked (not a 1.6.9 gate); any theme failure is still HIGH for 1.6.10 release QA.
- No baseline refresh without reviewed diffs (CURRENT-RULES baseline rule).
