# FIX-QA-1.6.12-nightly-baselines
Agent: Claude
Result: done

## What / why
Nightly qa:ui had 216 fails / 91 blocking after FIX-QA-1.6.12 refreshed only the pr matrix. Re-ran against the committed baselines (after `restore-baselines.mjs` reverted 463 stray uncommitted baseline rewrites): pass 2652, fail 216, blocking 91 (matches QA-1.6.12-followup).

## Cause table (shots read against baselines)
| Surface | Themes x sizes x scales | Diff | Cause | Action |
|---|---|---|---|---|
| settings | studio/hardware/gray/pink/hc-light 1366 + 1920 @100/@150; mirage/hc 3440 | 2.3-13.5% | Deliberate SettingsV1 layout: header Close moved, content shifted ~12px, extra settings row | refresh |
| profile | same set | 1.5-8.2% | same SettingsV1 / hardware-setup shell change | refresh |
| home 1920 (+mirage/hc 3440) | 1920@100/@150 all non-mirage/light themes | 3.7-6.5% | Fixture drift: baselines show one Today row; harness (FIX-1.6.9e) now writes the two-row state (qa-ui + f1, f1 gap badge). Not a chrome change | refresh |
| home 1366 | all | 0.30-0.39% (medium) | same Today row shift | refresh |
| dialog-command-search | gray 1920 6.3% (high); others 0.3-1.2% | same Today content behind the dialog | refresh |
| browser | all | 0.3-1.4% (medium) | REACH toolbar change (same as pr-matrix refresh) | refresh |
| music | many | 0.23-1.4% (medium) | not in this task's Owns | NOT refreshed (left for owner/manager) |

## Commits
- 50c8ccd5d refresh 209 settings/profile/home/dialog-command-search/browser baselines. Note: the update run rewrites whole surface families, so some already-passing rows in these five surfaces are included (byte-different within tolerance). All other rewritten families (254 files) were reverted with restore-baselines.

## Result (final nightly re-run)
`qa:ui: FAIL (pass 2832, fail 36, untested 5, blocking 1)`
- All blocking visual highs from settings/profile/home/dialog-command-search are gone.
- Remaining blocking 1 = `driver: browser real OS clicks` (ENVIRONMENT-BLOCKED for private drafts; its sub-checks all report true except overall exit 1).
- Remaining 35 fails are all medium `music-*` visual rows (0.23-1.4%, outside Owns).
- 5 untested (login/live/capture/image/documents: not present in this build).
Tests: no source changed; full npm test not run (baselines only).

## Follow-ups
- One combined task for music nightly baselines (35 medium rows) if prep wants a fully clean nightly; the music hover-snippet / transport button change was previously deliberate (FIX-QA-1.6.11-ui-gate).
- Manager: none to delete.
