## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (perf:budgets script commit after a3072c7c)
Done: cp2 partial (lazy Music/Convert/Split, focus helpers split); cp4 script alias perf:budgets
Next action: manager deletes stub src/renderer/src/lazyViews.tsx (sole cause of lint:boundaries FAIL); then measure startup/project open via harness, add Home/Recent/Library skeletons, add Home<2s/open<3s entries to budgets.json and wire perf:budgets into release QA, before/after table.
Failing: lint:boundaries + test/architectureScaffolding.test.ts "UI layer allowlist is current" only while the stub exists
Files in progress (uncommitted): src/renderer/src/lazyViews.tsx (stub to delete; untracked)

# Task

Status: ready
Model: sonnet
Id: UX-speed-budgets
Release: 1.6.9
Lane: A
Size: medium
Depends: none
Owns: src/renderer (loading states, lazy loading), src/main (startup path), scripts/perf, test/
Must-not-touch: native/ audio callback code

## Goal
Owner 2026-11-07 (ADDENDUM-UX-QUALITY UQ-1). The app must feel fast.

## Checkpoints
1. Measure on the owner's PC via PowerShell: cold start to interactive Home, warm start, project open (small/large music, video, combined), editor switch. Record baseline in the report.
2. Budgets: Home interactive <2 s cold, project open <3 s (large <6 s with progress), no renderer long task >100 ms during normal use. Fix the worst offenders (lazy-load editors, defer non-visible work, cache thumbnails).
3. Skeleton loading (theme tokens) for Home cards, Recent, Library, editors; no bare spinners. Respect Reduce motion.
4. Add a perf check script (npm run perf:budgets) that fails when a budget regresses >20%; wire into the release QA step.
5. Report planning/reports/UX-speed-budgets.md with before/after table, Status: done.


## Manager 2026-11-09 22:55
Held out of 1.6.9 per owner-approved replanning (Part A, A4). Re-placed by the M1 / Foundations Core plan (3464 autosave + crash recovery = Foundations Core P0).

## Manager 2026-11-09 23:00
Restored to the queue: owner revised direction (no 1.0 rush; private development continues with the full roadmap).


## Runner automatic check FAILED (2026-11-10T03:29:27)
After commit(s) 71f0a46..a3072c7: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261110-032923.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

