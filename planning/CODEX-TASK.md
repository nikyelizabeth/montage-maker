## STATE (updated 2026-11-20 by Claude)
Last commit: 5e7d3a08b 1.6.17 FIX-QA-1.6.17-nightly-video-baselines: refresh 52 nightly baselines
Done: cp1 (deliberate change confirmed by viewing images), cp2 (52 rows committed, rest restored), cp3 (nightly PASS 2868/0 fail/blocking 0)
Next action: none, task done; report planning/reports/FIX-QA-1.6.17-nightly-video-baselines.md
Failing: none
Files in progress (uncommitted): none from this task

# Task
Id: FIX-QA-1.6.17-nightly-video-baselines
Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Release: 1.6.17
Lane: A
Size: medium
Depends: QA-1.6.17-rerun
Owns: test/ui/baselines (rows named below only); planning/reports/FIX-QA-1.6.17-nightly-video-baselines.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md
Must-not-touch: product code, mirage/light/hc video baselines already refreshed by FIX-QA-1.6.17-ui-gate

# Do
`npm run qa:ui -- --matrix=nightly` (QA-1.6.17-rerun, planning/reports/qa-ui-1.6.16.md at that time): 52 fail, 20 blocking. All are visual diffs: video-{studio,hardware,gray,pink,hc-light} at 1366x768 and 1920x1080, 100/150% (2.7-10% vs 2% limit); medium: video-* and gallery-* at 3440x1440 (0.2-0.75%), gallery 1366x768 themes (0.20-0.26%), gallery-hc-light-1920x1080 1.72%.
1. Read the actual image vs baseline for one theme per group (studio, hardware, pink at 1366x768@100) and decide: deliberate change from the video-studio work (same cause as the pr themes fixed in FIX-QA-1.6.17-ui-gate) or a real rendering regression (clipped/invisible control, contrast). A real regression gets a product fix task, not a baseline refresh.
2. If deliberate: `--update-baselines` only for the rows above, commit only those rows, then `node planning/app/restore-baselines.mjs` so nothing else stays dirty.
3. Re-run the nightly matrix; done when blocking = 0 (or each remaining failure has a written reason). Check all themes readable (all-themes gate).

## Manager decisions
Nightly is tracked, not a release gate for 1.6.17 (QA-1.6.17-rerun decision); this runs before PREP but PREP does not depend on it.
