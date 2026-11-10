## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (ARCH-B0c triage report)
Done: checkpoints 1 and 2 (axe fixed and verified after build; classification table in planning/reports/ARCH-B0c-qa-ui-pr-triage.md)
Next action: manager signs off the stale baselines (home/library/studio bar labels, @150 sizes), then refresh only those rows with --update-baselines + restore-baselines.mjs (checkpoint 3); manager deletes stray src/renderer/src/thumbRefreshBus.ts (lint:boundaries FAIL).
Failing: qa:ui pr 88 blocking, all visual stale-baseline rows; lint:boundaries FAIL only because of the stray untracked thumbRefreshBus.ts
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: ARCH-B0c-qa-ui-pr-triage
Release: 1.6.11
Lane: A
Size: medium
Depends: ARCH-B0b-settings-loader-test
Owns: test/ui/baselines/ (only manager-signed rows), src/renderer/src/components/library switcher (aria-label only), planning/reports/
Must-not-touch: behaviour, settings format, unrelated UI

# Goal
B0b ended with `npm run qa:ui` pr matrix FAIL (125 fail, 94 blocking; planning/reports/qa-ui-1.6.8.md) that this task's changes did not cause. Triage: (1) axe `label-content-name-mismatch` on `.library-switcher` (serious) at every theme; (2) home/library visual diffs (5-10% pixels, limit 2%); (3) "screenshot size differs from baseline" at @150.

# Checkpoints
1. Classify every blocking row as stale baseline vs real regression (read both images). Done when a table is in the report.
2. Fix real regressions (the `.library-switcher` accessible name must contain its visible text). Done when axe rows pass.
3. Refresh only signed, deliberate baselines, then `node planning/app/restore-baselines.mjs`. Done when pr matrix has 0 blocking and `git status test/ui` is clean.

# Manager decisions
- Never refresh a baseline for an unexplained diff.
- Manager deletes stray untracked `src/renderer/src/thumbRefreshBus.ts` (fails architectureScaffolding test).


## Runner automatic check FAILED (2026-11-10T09:45:37)
After commit(s) b30412b..930e289: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261110-094533.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

