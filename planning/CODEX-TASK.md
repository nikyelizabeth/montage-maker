## STATE (updated 2026-11-10 by Claude)
Last commit: (see git log) ARCH-B0c: library switcher accessible name contains visible text
Done: checkpoint 2 (axe label-content-name-mismatch fix, test/known-libraries.test.ts 7/7, typecheck clean)
Next action: run `npm run qa:ui` pr matrix (background + wait-qa-ui.mjs), classify the visual/@150 size rows against baselines (checkpoints 1 and 3).
Failing: none known; pr matrix not re-run after the fix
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
