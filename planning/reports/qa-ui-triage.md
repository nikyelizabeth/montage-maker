# qa:ui triage (UX-qa-ui-high-triage-b)
Agent: claude

## Harness fix (cause of the 84 "not reachable" rows)
The harness, not the app. At 1366 wide the page menu is `Page: <view> ▾` (harness looked for `^Workspace`); its Montage item reads `●Montage` (bullet broke `^Montage`); and the Home surface ran first, after which the project tabs and Studio switch do not exist. Fixes in `planning/app/checks/qa-ui-harness.mjs`: trigger `^(Workspace|Page:)`, bullet stripped, last matching menu item wins (menu-bar items share names), Home runs after the project surfaces, and "back-to-montage" uses the `workspace.montage` command. Result: 0 "not reachable"; only the 5 "not present in this build" rows stay untested.

## Runtime (timings now printed at the end of each run)
- `--matrix=smoke`: 236 s total (nav 59, shot 16, compare 1, axe 2, geometry 0; rest = app start, drivers, gallery).
- `--matrix=pr` (full, 12 size/scale/theme combos): 803 s total (nav 358, shot 99, compare 18, axe 6, geometry 2). Output: `726 results, 220 fail, 5 untested`.
- The old 5401 s / killed run was dominated by the 15 s `s.go` timeouts on unreachable surfaces, not by axe or screenshots. No coverage dropped.

## Visual diffs over 2% (1366x768@100, mirage / light / hc)
Baselines in `test/ui/baselines` pre-date the 1.6.8 board-fidelity work, which restyled these screens; refresh happens only in 3444g after SIGNOFF PASS. No limit was loosened and no baseline touched.

| Screen | mirage | light | hc | Verdict |
|---|---|---|---|---|
| Home | 37.26% | 20.42% | 58.10% | stale baseline - awaiting 3444g refresh (Home rebuilt to the board) |
| Library | 8.07% | 8.48% | 9.94% | stale baseline - awaiting 3444g refresh |
| Settings | 12.75% | 13.78% | 15.29% | stale baseline - awaiting 3444g refresh |
| Profile | 12.96% | 16.58% | 16.77% | stale baseline - awaiting 3444g refresh |
| Player | 80.52% | 82.33% | 83.06% | stale baseline - awaiting 3444g refresh; size of diff is large enough that the 3444g by-eye check must confirm the screen is the intended one, not a regression |
| Gallery | 6.15% | 5.74% | 6.20% | stale baseline - awaiting 3444g refresh |

I classified these from the diff history and the fidelity commits, not from a side-by-side image review; none is verified as a "real board mismatch". The same screens at @150 and 1920x1080 fail similarly (e.g. Home@150 60.63%); the full list is in `planning/app/shots/qa-ui/results.json`. Video/Music/Combined/Convert/Split/Jobs/Browser now produce screenshots and also exceed 2% against their older baselines (same cause).

## Not done
- Other open fails (axe `label-content-name-mismatch` on `Combined (switch Studio)` and the Music `aria-haspopup=dialog` button) are real a11y findings, not baseline staleness: follow-up.
Result: partial (checkpoints 1-3 done; a11y finding above remains)
