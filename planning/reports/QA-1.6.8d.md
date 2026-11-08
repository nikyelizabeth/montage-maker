# QA-1.6.8d profile visual diffs
Agent: claude
Result: partial (0 critical/high; 8 medium hover rows remain, follow-up 3446eb)

## Cause (checkpoint 1)
- `npm run qa:ui -- --matrix=pr --only=1366x768@100` reproduced QA-1.6.8c exactly (profile-light 2.62% high, profile-mirage 1.21%, profile-hc 1.30%, settings-* 0.20-0.30%). Same % twice = deterministic.
- Read actual vs baseline: the Profile and Preferences dialogs now have the top accent line, header close X, footer strip (and Profile's footer 9 px lower). That is the shared Dialog change 514ae631 (+558168f8 button order); baselines predate it (last refreshed 26bb47ae). Intended, signed change, not a regression. Only the clock digits differ otherwise (masked/ignored).

## Fixes (checkpoint 2)
Refreshed only the deliberately affected rows with `--update-baselines --only=<combo>`, staged just those, committed, then `node planning/app/restore-baselines.mjs` (0 still differ, tree clean):
- 470d32d2: profile + settings x hc/light/mirage @1366x768@100 (6 rows)
- 76bdb395: profile x3 @1920x1080@150
- 2505bcbe: profile x3 @1920x1080@100
Thresholds unchanged. No src change.

## convert-light/hc @150 (checkpoint 3)
Did not fail in two later runs (single combo and full matrix); not reproduced, so no change. player-mirage/light/hc, home-* and video-* @1920x1080@150 DO still fail (below).

## Remaining (medium): 8 rows at 1920x1080@150
home-{mirage,light,hc}, player-{mirage,light,hc}, video-{light,hc}: 0.49-1.44%, regions at the right column / bottom-right. The actual shots (planning/app/shots/qa-ui/home-light-1920x1080@150.png) show a hover on "Open Library" plus its tooltip "Open the Library workspace" that the baseline lacks, and "CPU/Disk" status text differences. The harness dispatches only synthetic JS events (no CDP Input), so this is the real OS cursor resting over the window: environmental, reproduced in both the --only run and the full run, not an app regression. I did not touch the harness (outside Owns) nor refresh these baselines (would bake in the hover).

## Final pr matrix
Full `npm run qa:ui` (before the profile @1920x1080@100 refresh): 730 checks, 714 pass, 11 fail, 5 untested, blocking 0. The 3 profile @100 rows were fixed afterwards (verified by an `--only=1920x1080@100` run: 202 pass, 0 fail). Expected after both: the 8 hover rows only. `npm run build` OK. No full re-run of the whole matrix after the last baseline commit (not repeated for time).

## Follow-up
planning/queue/3446eb-QA-1.6.8e-cursor-hover.md
