# UX-rename-baseline-signoff (1.6.9)

Agent: Claude
Result: partial
Commits: fa137640 (CP3, combined-mirage-1366x768@100 baseline only)
Follow-up: `planning/queue/3495zbbb-UX-rename-baseline-signoff-b.md`

## Journey status
No change to any user journey (test/ui baselines and reports only, no src/ change).

## Checkpoint 1: sign-off (PASS)
- `planning/reports/fidelity/SIGNOFF.md` line 83 (2026-11-08 17:16, "App chrome (menu row, page selector, Music Video label, AI button, estimate chip)"): PASS (target), baselines to be refreshed once after 3451ye..yi.
- SIGNOFF line 90 (2026-11-09 00:28): one page selector PASS.
- `planning/CURRENT-RULES.md` owner decisions 2026-11-08 15:45/15:55 PT: menu row `File Edit View Media AI Tools Window Help`, single left page pill, "Music Video" label.
- Menu row also confirmed in the current shot `planning/app/shots/qa-ui/home-mirage-1366x768@100.png` (menu row File Edit View Media AI Tools Window Help, page tabs Home Library Player Browser Split Convert Jobs, "Search proje... Ctrl K").

## Checkpoint 2: two qa:ui runs (PASS: runs agree)
Command: `npm run qa:ui -- --matrix=pr --only=1366x768@100` (run twice, no baseline update).
- Run 1: `qa:ui: FAIL (pass 168, fail 34, untested 5, blocking 20)`
- Run 2: `qa:ui: FAIL (pass 168, fail 34, untested 5, blocking 20)`
- Same 34 failing rows in both runs, same percentages except `video-mirage-1366x768@100` (1.36% run 1, 1.32% run 2; region x8-1213 in run 1, x8-856 in run 2).
- Library rows are **not** flaky in this run: `library-mirage` 5.99% and `library-light` 14.01% identical in both runs (the earlier "reachability flake" note did not reproduce). Untested rows (login, live, capture, image, documents) are "not present in this build".

## Checkpoint 3: refresh (PARTIAL: 1 row refreshed and proven; 26 in-scope rows not refreshed)
Ran `npm run qa:ui -- --matrix=pr --only=1366x768@100 --update-baselines` (PASS 202, fail 0, untested 5), which rewrote 39 rows. Then `node planning/app/baseline-pixel-diff.mjs` style bbox check (`node planning/app/checks/baseline-pixel-diff.mjs`) gave the changed-pixel bounding box for each rewritten row:

| row (1366x768@100) | changed px | bbox | cause / decision |
|---|---|---|---|
| combined-mirage | 2434 | 362,9-740,21 | **refreshed (fa137640)**: only the title label "Combined" -> "Music Video" |
| combined-light / -hc | 102378 / 89653 | 44,9-1365,767 / 44,9-1365,765 | body changed too: NOT refreshed (unproven) |
| video-mirage | 13808 | 8,9-856,584 | body changed: NOT refreshed |
| video-light / -hc | 71226 / 55601 | full width to y767 / y765 | NOT refreshed |
| convert-mirage | 16888 | 44,9-1068,764 | NOT refreshed |
| convert-light / -hc | 63252 / 46758 | full | NOT refreshed |
| split-mirage | 16403 | 44,9-1068,764 | NOT refreshed |
| split-light / -hc | 111344 / 96669 | full | NOT refreshed |
| jobs-mirage | 15333 | 44,9-1068,764 | NOT refreshed |
| jobs-light / -hc | 107426 / 94986 | full | NOT refreshed |
| home-mirage | 12945 | 130,7-1075,764 | NOT refreshed |
| home-light / -hc | 103444 / 91197 | 72,7-1365,767 / 130,7-1365,765 | NOT refreshed |
| dialog-command-search-mirage | 7450 | 130,7-1075,763 | NOT refreshed |
| dialog-command-search-light / -hc | 26959 / 22369 | 72,7-1361,767 / 130,7-1353,765 | NOT refreshed |
| profile-mirage | 7227 | 130,7-1075,763 | NOT refreshed |
| profile-light / -hc | 26342 / 22349 | 131,7-1361,767 / 130,7-1353,765 | NOT refreshed |
| player-mirage | 12667 | 130,7-1075,764 | NOT refreshed |
| player-light / -hc | 13987 / 13518 | 72,7-1075,764 / 130,7-1075,764 | NOT refreshed |

Why 26 rows are not refreshed: the bounding boxes extend below the 73 px chrome band into the page body (most reach y 764-767). The chrome change explains the top band, but I could not prove the body diff is chrome-only. Checking that needs a HEAD-vs-new side-by-side per row; the `git show`/`git checkout` route was refused in this session, so the old images could not be viewed. The rule is not to refresh unexplained diffs, so these stay at HEAD. The gate therefore still fails on these rows. Expected after restore: 33 visual fails (not re-run after restore; see follow-up).

Out of scope, restored to HEAD (not refreshed, per the task's manager decision):
- library x3 (`library-mirage` 62799 px, `library-light` 146981 px, `library-hc` 143555 px): the fixture state changed (baseline shows a Media Player popup and a "fresh" library; the current shot shows "Library folder not found"). Not a rename change.
- music x3 (`music-light` 92108 px full; `music-mirage` 1190 px and `music-hc` 1222 px at 595,35-946,65): owned by the music-studio-bar fidelity task.
- settings x3 (4151 to 16221 px, bbox 72..130,7 to 1353..1361,767): not in this task's row list.
- gallery x3 (82 px at 1354,330-1362,341, a single small region): not in this task's row list.

Restore: `node planning/app/restore-baselines.mjs` -> `38 changed, 38 restored to HEAD, 0 untracked moved, 0 mismatches, 0 still differ`. `git status --short test/ui/baselines` is empty after the restore.

## Checkpoint 4: Music Video studio shots (PASS, nothing re-shot)
The shots already exist (not missing), so nothing was retaken:
- `planning/reports/fidelity/UX-rename-1366x768-video-bar.png`
- `planning/reports/fidelity/UX-rename-1366x768-music-video-bar.png`
- `planning/reports/fidelity/UX-rename-1440x900-video-bar.png`
- `planning/reports/fidelity/UX-rename-1440x900-music-video-bar.png`
- `planning/reports/fidelity/UX-rename-1440x900-home-create.png`

The Music Video chip shot for docs is still owned by 3495bb (not done here).

Onboarding tile shot (manager note): **not copied (gap).** The source `planning/app/shots/onboarding-1440x900/onboarding-step2-what-to-make.png` exists, but the copy command (`cp`) was refused in this session. Target: `planning/reports/fidelity/UX-rename-onboarding-1440x900-step2-what-to-make.png`. Follow-up.

## Checkpoint 5: full test and build (PASS)
- `npm run typecheck`: no errors (tsc --noEmit, no output).
- `npm test`: `ℹ tests 2997`, `ℹ pass 2996`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 1`, `ℹ todo 0`, duration 72.5 s.
- `npm run build`: electron-vite build of main, preload and renderer finished (`✓ built in 408ms`, `✓ built in 19ms`, `✓ built in 653ms`). Two INEFFECTIVE_DYNAMIC_IMPORT warnings (storage.ts, animatedWebp.ts) were emitted and are pre-existing, not from this task.

## Commands refused by the session (named as required)
- `date -Is` (refused once, then accepted on retry); `git checkout HEAD -- test/ui/baselines/home-mirage-1366x768@100.png` (refused); `cp planning/app/shots/onboarding-1440x900/... planning/reports/fidelity/...` (refused). The `cp` and `git checkout` refusals were not worked around.

## Uncommitted state
- `planning/CODEX-TASK.md` has the manager's pre-existing uncommitted changes. Its STATE/Status edit is not committed, so as not to commit those changes.
- Pre-existing dirty paths on entry (not committed by this task): planning/CURRENT-RULES.md, planning/app/checks/*, many planning/app/shots/*.png, deleted planning/queue/* files, planning/reports/* (see git status at session start), and untracked `Testing/`. The `qa:ui` runs also rewrote `planning/app/shots/qa-ui/*` and `planning/reports/qa-ui-1.6.8.md` (untracked by this task's commits).

## Follow-ups
1. `planning/queue/3495zbbb-UX-rename-baseline-signoff-b.md`: prove or refuse the 26 in-scope body diffs (HEAD vs new side by side), refresh only the proven rows, copy the onboarding shot, re-run qa:ui and report.
2. The 3451yi3 item (Video/Music Video menu row shows Timeline and Clip menus) is not this task's.
