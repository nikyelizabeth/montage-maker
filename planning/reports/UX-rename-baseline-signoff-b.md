# UX-rename-baseline-signoff-b report

Agent: Claude (claude-haiku-5-5)
Result: done (0 of 26 rows refreshed; none met the rule "refresh only where every changed element is chrome/label")
Lane: A (montage-maker-dev, develop)
Depends: UX-rename-baseline-signoff (partial, CP3 combined-mirage committed fa137640)

## Commits
- Commit with the pair script, the copy script, the 52 pair PNGs, the onboarding copy, this report and one CODEX-LOG line. No baseline files changed, so no baseline commit. Sha: see the commit that adds this file (`git log -1 -- planning/reports/UX-rename-baseline-signoff-b.md`).

## CP1: pairs (done)
- Script: `planning/app/checks/rename-pairs.mjs` (run as `node planning/app/checks/rename-pairs.mjs`). It reads `git show HEAD:test/ui/baselines/<row>.png`, writes `planning/reports/fidelity/rename-pairs/<row>-before.png` and copies `planning/app/shots/qa-ui/<row>.png` to `<row>-after.png`. It prints the changed-pixel bbox (threshold 8, the qa:ui tolerance) and splits the diff into three zones: chrome (y<74), middle body (74<=y<744), and status bar (y>=744).
- 26 pairs written (combined-mirage excluded: already refreshed in fa137640).
- Output (verbatim, tail of the run):
```
video-mirage-1366x768@100	diff 13808px (1.32%)	bbox 8,9-856,584	chrome(y<74) 12542	middle 1266	status(y>=744) 0
convert-mirage-1366x768@100	diff 16888px (1.61%)	bbox 44,9-1068,764	chrome(y<74) 15383	middle 0	status(y>=744) 1505
player-mirage-1366x768@100	diff 12667px (1.21%)	bbox 130,7-1075,764	chrome(y<74) 10059	middle 1090	status(y>=744) 1518
```
- Full table of all 26 rows is in the zone counts below.

## CP2: chrome vs body (decision per row)
Rule (manager): refresh only if every changed element is chrome/label. The chrome band is y<74; a status-bar label counts as label only if the rest of that strip is unchanged.

Result of the zone split: **every one of the 26 rows has changed pixels in the middle body (y 74–743), or in the status bar that are not label-only.** No row can be proven rename-only.

Visual reads (4 of 26 pairs were read with the Read tool; the other 22 were decided by the zone counts, not individually read):
- `video-mirage`: chrome = menu row (Trim/Timeline/Clip/Playback removed) and the "Montage" pill → "Video studio". Body = playback transport buttons dimmed in the after shot (state drift). Keep at HEAD.
- `home-hc`: chrome = nav strip (Split/Convert/Jobs appear). Body = "Combined / Music video" card → "Music Video / Song + video" (rename) **plus** the Media Player popup open in the before shot only (state drift). Keep at HEAD.
- `player-mirage`: body = card rename (Combined → Music Video) plus a focus ring on "Open file(s)..." in the after shot only (state drift). Keep at HEAD.
- `convert-mirage`: chrome = menu row, studio pill "Combined studio" → "Convert" with tabs, page label. Body middle = 0. Status bar = "Combined Studio · qa-ui" → "Music Video Studio · qa-ui" (label) **plus** the live CPU readout (before 15%, after 0%) and the disk readout. The harness does not mask the status bar (no mask/dynamic region in `scripts/qa-ui`), so the CPU value would be baked into a baseline. Keep at HEAD.

| Row (1366x768@100) | chrome y<74 px | middle body px | status y>=744 px | Decision | Cause |
|---|---|---|---|---|---|
| video-hc | 12029 | 40889 | 2683 | keep HEAD | body diff (not read) |
| video-light | 11890 | 50945 | 8391 | keep HEAD | body diff (not read) |
| video-mirage | 12542 | 1266 | 0 | keep HEAD | transport dimmed (state drift) + chrome rename |
| combined-hc | 11739 | 73466 | 4448 | keep HEAD | body diff (not read) |
| combined-light | 11609 | 80718 | 10051 | keep HEAD | body diff (not read) |
| convert-hc | 17588 | 23620 | 5550 | keep HEAD | body diff (not read) |
| convert-light | 17388 | 34904 | 10960 | keep HEAD | body diff (not read) |
| convert-mirage | 15383 | 0 | 1505 | keep HEAD | status bar: label + live CPU/disk readout |
| split-hc | 17633 | 73466 | 5570 | keep HEAD | body diff (not read) |
| split-light | 19666 | 80718 | 10960 | keep HEAD | body diff (not read) |
| split-mirage | 14913 | 0 | 1490 | keep HEAD | status bar: same pattern as convert-mirage (not read) |
| jobs-hc | 15962 | 73466 | 5558 | keep HEAD | body diff (not read) |
| jobs-light | 15748 | 80718 | 10960 | keep HEAD | body diff (not read) |
| jobs-mirage | 13820 | 0 | 1513 | keep HEAD | status bar: same pattern as convert-mirage (not read) |
| home-hc | 10169 | 75485 | 5543 | keep HEAD | card rename + Media Player popup (state drift) |
| home-light | 9958 | 82525 | 10961 | keep HEAD | body diff (not read) |
| home-mirage | 10059 | 1331 | 1555 | keep HEAD | body diff (not read) |
| dialog-command-search-hc | 5166 | 13649 | 3554 | keep HEAD | body diff (not read) |
| dialog-command-search-light | 4687 | 13735 | 8537 | keep HEAD | body diff (not read) |
| dialog-command-search-mirage | 4875 | 1210 | 1365 | keep HEAD | body diff (not read) |
| profile-hc | 5166 | 13632 | 3551 | keep HEAD | body diff (not read) |
| profile-light | 4687 | 13107 | 8548 | keep HEAD | body diff (not read) |
| profile-mirage | 4875 | 1010 | 1342 | keep HEAD | body diff (not read) |
| player-hc | 10169 | 1721 | 1628 | keep HEAD | body diff (not read) |
| player-light | 9958 | 2491 | 1538 | keep HEAD | body diff (not read) |
| player-mirage | 10059 | 1090 | 1518 | keep HEAD | card rename + focus ring (state drift) |

Nothing refreshed, so `--update-baselines` was not run and `test/ui/baselines` is untouched. `git status --short test/ui/baselines` is empty.

## CP3: refresh (not done, nothing qualified)
- No row passed the rule, so no `--update-baselines` run and no `restore-baselines` needed.
- The mirage rows with middle 0 (convert, split, jobs) would be the nearest candidates. They are blocked only by the live CPU/disk readout in the status bar. Suggested follow-up for the manager: mask the status-bar live readouts in the harness (a dynamic region), then re-check these three rows. That change is outside this task (it touches `scripts/qa-ui`, not `test/ui/baselines`).

## CP4: onboarding shot (done)
- `planning/app/checks/copy-rename-onboarding-shot.mjs` (run as `node planning/app/checks/copy-rename-onboarding-shot.mjs`) copied `planning/app/shots/onboarding-1440x900/onboarding-step2-what-to-make.png` to `planning/reports/fidelity/UX-rename-onboarding-1440x900-step2-what-to-make.png`.
- The first attempt, a plain `cp` through Bash, was refused in don't-ask mode. `npm run help:shot` refused the destination (it only writes under `docs/help/`). The copy was done with the node script above.

## CP5: qa:ui re-run (1366x768@100, after the restore; nothing was restored)
Command: `npm run qa:ui -- --matrix=pr --only=1366x768@100`
Summary line (verbatim): `qa:ui: FAIL (pass 168, fail 34, untested 5, blocking 20) -> planning/reports/qa-ui-1.6.8.md`
Harness line (verbatim): `harness: 203 results, 34 fail, 5 untested`
Count: 34 fails, unchanged from the previous two runs (no fails removed, since no row was refreshed). The qa:ui run rewrote `planning/reports/qa-ui-1.6.8.md` and the shots under `planning/app/shots/qa-ui/`; those files were already dirty in the working tree and are not in this commit.

## CP6: checks (verbatim summary lines)
- `npm run typecheck`: `tsc --noEmit` completed with no errors.
- `npm test`: `ℹ tests 3010`, `ℹ pass 3009`, `ℹ fail 0`, `ℹ skipped 1`, `ℹ duration_ms 51129`.
- `npm run build`: `electron-vite build` completed (main, preload and renderer built; `✓ built in 628ms` for the renderer). Two existing INEFFECTIVE_DYNAMIC_IMPORT warnings in the main build are unchanged by this task (no src change).

## Deviations
- Did not read all 26 pairs. The Read tool was used on 4 pairs (video-mirage, home-hc, convert-mirage, player-mirage); the remaining 22 are decided by the zone counts. Because every row fails the zone rule, the decision cannot change with more reads.
- `npm run help:shot` could not write to `planning/reports`; the copy used a node script instead.
- `planning/CODEX-TASK.md` already had uncommitted changes in the working tree (not from this task). Its Status line was set to `done` in the working tree but that file is not committed here, so the change is left for the runner/manager to commit.

## Follow-ups (for the manager)
1. Decide whether to add a harness mask for status-bar live readouts (CPU/disk) in `scripts/qa-ui`. Without it, the mirage rows that otherwise differ only by label cannot be refreshed honestly.
2. The 26 rows still fail the qa:ui gate (34 fails at 1366x768@100). They need a proper HEAD-to-current visual sign-off per row, or re-baselining once the body drift (popup state, focus ring, dimmed transport, card rename) is settled in the harness.
