## STATE (updated 2026-11-11 by Claude)
Last commit: 2e43c818 3511ya: refresh stale nightly 1920x1080@150 baselines
Done: CP1, CP2 + CP3 for 1366x768 and 1920x1080 at @100/@150 (re-runs PASS); report planning/reports/3511ya.md
Next action: run follow-up planning/queue/3511yb (3440x1440 @100/@150).
Failing: none (state-flake rows music/home/command-search/settings of mirage/light/hc not refreshed, docs/FLAKY.md)
Files in progress (uncommitted): report, FLAKY.md, queue 3511yb, log (committed with this STATE)

Status: done
Model: sonnet
Id: 3511ya-QA-nightly-baseline-refresh
Release: 1.6.10
Lane: A
Size: medium
Depends: 3511y-QA-nightly-visual-triage
Owns: test/ui/baselines, planning/reports, docs/FLAKY.md
Must-not-touch: src, security policy, native source
Tests: `npm run qa:ui -- --matrix=nightly --only=<combo>`, then `node planning/app/restore-baselines.mjs`

## Context
planning/reports/3511y.md classified the nightly failures: no code regression; the large diffs are stale baselines (Settings redesign, Profile inside Settings, Media tools wizard for Convert/Split, Player page, top bar in studio/hardware/gray/pink/hc-light themes, 150% studio-family baselines with a different size) and a DEV-badge difference because `out/` was a stable-channel build.

## Checkpoints
1. Run `npm run build` with no MM_CHANNEL (dev channel). Re-run nightly `--only=1366x768@100`. Done when the *-mirage/*-light/*-hc DEV-badge rows pass without refresh (if they still fail, that is a real regression: fix it first).
2. For the stale rows only, Read baseline and new shot for each page family and theme, list the diff in the report, then `--update-baselines` for 1366x768@100 and @150 and the other nightly combos. Commit only rows listed as stale; run `node planning/app/restore-baselines.mjs` so no unrelated baseline stays dirty. Done when a re-run of each combo shows no stale-baseline failures.
3. Check every theme (Mirage, Studio, Hardware, Light, Gray, Pink, HC) for readable text and visible controls in the new shots. Done when the report has a per-theme line.

## Manager decisions
- No bulk refresh without the per-family review in checkpoint 2.
- Nightly stays tracked for 1.6.9; any theme failure remains HIGH for 1.6.10 release QA.
