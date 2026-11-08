# QA-1.6.8f-deterministic-shots
Agent: claude
Result: done

## What changed
`planning/app/checks/qa-ui-harness.mjs` (shot preparation only): STABILIZE (run before every shot, now also before gallery shots) first blurs the focused element, awaits `document.fonts.ready` and two animation frames. Animation/transition freeze and pointer parking were already in place.
Focus is NOT blurred when it is inside a dialog (`[role=dialog]`, `dialog`, `[aria-modal]`): see run table.

## Runs (pr matrix, no --update-baselines)
| Run | Harness | Checks | Pass | Fail | Notes |
|---|---|---|---|---|---|
| 1 | blur everywhere | 730 | 705 | 20 | Profile / Player / Browser rows no longer fail. Failing: settings-{mirage,light,hc} at 1366x768@100/150 and 1920x1080@100/150 (1.1-1.7%), dialog-command-search-{mirage,light,hc} 1366x768@100/150 plus hc 1920x1080@100/150 (0.21-0.38%) |
| 2 | blur everywhere | 730 | 705 | 20 | the same 20 rows, percentages within 0.02 pt => stable, not non-deterministic |
| 3 | blur skipped inside dialogs | 730 | 725 | 0 | 5 untested, 0 blocking |

## Cause of the stable diffs (runs 1-2)
Side-by-side `planning/reports/fidelity/qa-f-settings-compare.png`: the baseline shows the dialog's autofocused search field with its focus ring; my blur removed it. That is a harness-induced difference (and would hide real app UI), not the Profile/Dialog restyle. No baseline was refreshed; the harness was corrected instead.
Remaining minor live-data noise (status bar CPU/Disk) is under threshold.

## Final
Checks 730, pass 725, fail 0, untested 5, blocking 0. `git status test/ui/baselines` clean (restore-baselines not needed: no --update-baselines run).
Profile rows pass without any refresh, so no real ProfileDialog app difference exists; step 4 src fix not needed.

Not done: none.
