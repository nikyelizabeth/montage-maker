## STATE (updated 2026-11-11 by Claude)
Last commit: 523d25e4 (@100) + @150 refresh commit
Done: 1, 2, 3
Next action: none; task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: 3511yb-QA-nightly-baseline-refresh-3440
Release: 1.6.10
Lane: A
Size: medium
Depends: 3511ya-QA-nightly-baseline-refresh
Owns: test/ui/baselines, planning/reports, docs/FLAKY.md
Must-not-touch: src, security policy, native source
Tests: `npm run qa:ui -- --matrix=nightly --only=3440x1440@100` and `@150`, then `node planning/app/restore-baselines.mjs`

## Context
3511ya refreshed the stale studio/hardware/gray/pink/hc-light rows plus profile-* rows for 1366x768 and 1920x1080 at @100 and @150 (see planning/reports/3511ya.md). The 3440x1440 @100/@150 combos were not run.

## Checkpoints
1. Run each combo without `--update-baselines`. Done when the failing rows are listed and classified (stale vs state flake) from a Read of baseline and new shot per page family.
2. Refresh only stale rows with `--update-baselines`, stage with git add path globs (themes studio, hardware, gray, pink, hc-light, plus profile-*), commit, then `node planning/app/restore-baselines.mjs`. Do NOT refresh music/home/dialog-command-search/settings rows of mirage/light/hc (state flake, docs/FLAKY.md). Done when a plain re-run shows only those flake rows failing.
3. Per-theme readability line in the report for Mirage, Studio, Hardware, Light, Gray, Pink, HC.

## Manager decisions
- Same selection rule as 3511ya. No bulk refresh. Nightly stays tracked; any theme failure remains HIGH for 1.6.10 release QA.
- Optional separate task: make the harness wait for audio `ready` and the coverage chip before shooting (removes the flake rows).
