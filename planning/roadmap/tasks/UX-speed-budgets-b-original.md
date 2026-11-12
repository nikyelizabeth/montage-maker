## STATE (updated 2026-11-10 by Codex)
Last commit: 15bd3489 UX-speed-budgets-b cp2+cp3 (Claude)
Done: cp2 and cp3 (prior agent; not rerun this session)
Next action: Wait for manager deletion of src/renderer/src/lazyViews.tsx, then rerun lint:boundaries and complete cp1/cp4.
Failing: recorded autocheck lint:boundaries exit 1, new UI layer violation src/renderer/src/lazyViews.tsx; dependency still unmet (Test-Path returned True).
Files in progress (uncommitted): pre-existing dirty paths recorded in planning/reports/UX-speed-budgets-b.md; Codex changed planning state/report/log only; no commit.
Waiting: Depends requires manager deletion of src/renderer/src/lazyViews.tsx. Manager: delete that stub and stray test/zzScratchTheme.test.ts (both still exist). Status remains ready pending dependency.
# Task

Status: ready
Model: sonnet
Id: UX-speed-budgets-b
Release: 1.6.9
Lane: A
Size: medium
Depends: manager deleted src/renderer/src/lazyViews.tsx (emptied stub)
Owns: src/renderer (loading states), scripts/perf, scripts/bench-budgets.mjs, docs/benchmarks/budgets.json, test/
Must-not-touch: native/ audio callback code

## Goal
Finish UX-speed-budgets (see planning/reports/UX-speed-budgets.md). Code-splitting of Music/Convert/Split is done (a3072c7c).

## Checkpoints
1. Measure cold/warm start to interactive Home and project open via the app harness (isolated MM_DATA); record baseline. Done when the numbers are in the report.
2. Skeletons (shared `Skeleton`) for Home cards, Recent, Library; Reduce motion respected. Done when a small render test shows the skeleton, then content.
3. `npm run perf:budgets` extending `compareBudgets` (fail on >20% regression), budgets from checkpoint 1. Done when it passes on the baseline and fails on a doctored result (test).
4. Report with before/after table; Status done.

## Manager decisions
- Lazy views live in components/lazyViews.tsx; no further lazy-loading of modules App still imports statically for exports.


## Runner automatic check FAILED (2026-11-10T03:36:42)
After commit(s) 5ff7454..15bd348: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261110-033638.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.
