## STATE (updated 2026-11-12 by Claude)
Last commit: see git log (FIX-QA-1.6.9e-home-today cp1-2)
Done: cp1 (cause: f1 Today row lost to a localStorage flush race when makeProject kills the app), cp2 (harness writes the f1 Today row deterministically; 6 profile baselines @100/@150 refreshed; --only=1920x1080@100 and @150 pass)
Next action: cp3 browser real-OS-clicks driver row (run it alone, fix parsing or browser), then cp4 music-*-1366x768 diffs, then the pr matrix once.
Failing: none at 1920x1080 @100/@150 after this commit; pr matrix not yet re-run
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Id: FIX-QA-1.6.9e-home-today-browser-driver
Release: 1.6.9
Lane: A
Size: medium
Depends: FIX-QA-1.6.9e-health-profile-hc
Owns: src/renderer/src/components/HubView.tsx, src/renderer/src/store/todaySteps.ts, scripts/qa-ui, planning/app/checks/qa-ui-harness.mjs, planning/reports, planning/CODEX-LOG.md, planning/CODEX-TASK.md
Must-not-touch: security policy, native source, encryption, test/ui/baselines except the Home-based rows named below after a manager-signed decision
Tests: typecheck, test/todaySteps*.test.ts if present, `npm run qa:ui -- --only=1920x1080@100` (about 3 min), then the pr matrix once at the end (qa:ui with run_in_background + wait-qa-ui.mjs)

## Findings from FIX-QA-1.6.9e-health-profile-hc (cp1 done, cp2 diagnosed)
`npm run qa:ui -- --only=1920x1080@100` fails 9 rows: home/dialog-command-search/settings x mirage/light/hc. In every row the diff region is x24-1579 y624-954 (the Home page behind the dialog). The Settings > Profiles dialog itself is pixel-identical to its baseline (both images read). Cause: the Home "Today" card shows TWO rows (qa-ui and f1, both "1 gap in coverage") where the baseline (refreshed 2026-11-11, 0065743a) shows one, so the Tools cards sit about 38 px lower. The Today rows come from per-profile localStorage (store/todaySteps.ts todayRowsFor). High contrast fails hardest (4.3-6.5%) only because its borders/text are sharper; there is no HC-specific regression.

## Checkpoints
1. Find why f1 gets a Today row in this run and not when the baselines were made (what opens or records f1 before the Home shots: harness order, a recorded step, or a code change). Done when the cause is named in the report.
2. Make it deterministic: either the harness gives the same Today state in every run (preferred), or, if the two-row state is the correct steady state, a manager-signed refresh of ONLY the Home-based rows at 1920x1080 @100/@150 (home, dialog-command-search, settings, profile in mirage/light/hc), followed by `node planning/app/restore-baselines.mjs`. Done when `--only=1920x1080@100` and `--only=1920x1080@150` pass.
3. Browser real OS clicks driver row (high in QA-1.6.9e; it printed every sub-check true with exit 0): the `--only` run does not execute it. Find how the pr matrix runs this driver (grep planning/app/checks and scripts/qa-ui/run.mjs for the browser driver id), run it alone with full output. If all sub-checks are true and the row still fails, fix the result parsing; if a sub-check is false, fix the browser. Done when the row passes in a pr run.
4. music-*-1366x768@100 (0.38-0.44%) mirage/light diffs: fix if cheap, else list for QA-1.6.9f.

## Manager decisions
No gate weakening; no baseline refresh without cause named and the Home-based scope above. Hidden profiles never shown. Keep `health:check` passing (cp1 of the parent task already restored it; run it again after any change).
