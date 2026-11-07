## STATE (updated 2026-11-07 by Claude)
Last commit: (this commit) 1.6.8 UX-video-efficiency-measure-b cp1
Done: cp1 (openByMenu uses the compact header Menu > File > Open…; jobs 4, 5, 12 measured, job 7 "Add title" still not reachable by the counter, 6/8/9/10/11 need the video fixture)
Next action: cp2 — generate video+audio clip and beat music fixtures with the bundled ffmpeg, add data-testid to the Text/Effects/Volume/Music controls, point the counter at them (jobs 6, 7, 8, 9, 10, 11).
Failing: none (job 7 not reachable: Text panel "Add title" button not found; job 11: image clips have no Volume)
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-video-efficiency-measure-b
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-studio-organization-pass
Owns: scripts/ux-click-count.mjs, planning/app/checks/ux-click-count.mjs, planning/app/checks/lib/fresh.mjs, test/fixtures (video fixture), src/renderer (Video Studio only where a job is unreachable or too slow), docs/spec/2026-11-07-video-ux-efficiency.md
Must-not-touch: native/, export pipeline behaviour

## Goal
Continue UX-video-efficiency-measure (all of its checkpoints are still open): measure the 12 common Video jobs on the old flow and the current build and show >=25% fewer clicks, or list each miss with its reason.

## Manager decisions (already made)
- Old flow = the commit just before the first 1.6.8 UX-video-efficiency commit (8cf4b644^), built in a separate git worktree under %TEMP% (never the main checkout `..\montage-maker`, never stable data). Link or install node_modules there, run `npm run build`, run the same counter with cwd = that worktree. Remove the worktree afterwards.
- planning/app/checks/ux-click-count.mjs was restored by the previous session (an unrelated styles commit had deleted it); keep it in planning/app/checks.

## Checkpoints
1. Fix `makeProject`/`open` in planning/app/checks/lib/fresh.mjs (fails with "The base project did not open", menu/open flow changed). Done when `planning/hw.ps1 check planning/app/checks/ux-click-count.mjs` runs jobs 4, 5, 7, 12 again and writes planning/app/shots/ux-click-count-results.json.
2. Fixture: licence-clean video clip with audio (generate with the bundled ffmpeg from lavfi sources) and a music track with beats, so jobs 6, 8, 9, 10, 11 are reachable. Counter targets stable test ids (add `data-testid` to the controls if missing), not text. Done when each of those jobs reports `measured`.
3. Baseline on the old-flow worktree, all 12 jobs. Done when the results JSON for the old build exists.
4. Table old / new / change for all 12 in docs/spec/2026-11-07-video-ux-efficiency.md section 10. If overall < 25% fewer, change layouts/shortcuts/defaults for the worst jobs (no feature removed; reachability test passes) and re-measure, or list each remaining miss with its reason.
5. Report planning/reports/UX-video-efficiency-measure-b.md with the final table; Status: done.
