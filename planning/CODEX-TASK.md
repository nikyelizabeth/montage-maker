## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (UX-speed-budgets-b cp2+cp3)
Done: cp2 (Recent cover skeleton, test/hubSkeleton.test.ts), cp3 (perf:budgets 20% test in test/benchBudgets.test.ts)
Next action: cp1 baseline via app harness (isolated MM_DATA), then cp4 before/after table in planning/reports/UX-speed-budgets.md and Status done.
Failing: architectureScaffolding "UI layer allowlist" (untracked stub src/renderer/src/lazyViews.tsx still exists; manager must delete); audioEncode "stem batch" (fails alone too, rm race, outside this task)
Files in progress (uncommitted): src/renderer/src/lazyViews.tsx (stub, not mine to commit), test/zzScratchTheme.test.ts (not mine)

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
