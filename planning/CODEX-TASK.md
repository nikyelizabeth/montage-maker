## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (cp2 partial, subject "UX-video-efficiency-measure-c cp2 partial")
Done: cp1, cp2 complete: all 12 jobs report on the new build (run ux-click-count.mjs): 4=2, 5=2, 6=5 (clip, Effects tab, Transition group, Override, pick kind), 7=3, 8=3, 9=4, 10=2 (open Music section, Fit to music), 11=4 (clip, Effects tab, Masking/sound group, drag), 12=2; 1,2,3 by definition (3,1,1). Results JSON: planning/app/shots/ux-click-count-results.json.
Next action: cp3 old-flow baseline: per the 11:18 CORRECTION use dist-dev "Montage Maker Dev 1.6.6 win-x64.zip" (extract to a new empty %TEMP% dir) or a worktree of the 1.6.6 commit if the counter needs source (counter needs data-testids text-add-title/transition-select/clip-volume, absent in old builds, so the old counter must fall back to text matching), then cp4 table, cp5 report.
Failing: none
Files in progress (uncommitted): none after this commit

# Task

Status: ready
Model: sonnet
Id: UX-video-efficiency-measure-c
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-video-efficiency-measure-b
Owns: scripts/ux-click-count.mjs, planning/app/checks/ux-click-count.mjs, planning/app/checks/lib/fresh.mjs, test/fixtures (video fixture), src/renderer (Video Studio only where a job is unreachable or too slow), docs/spec/2026-11-07-video-ux-efficiency.md
Must-not-touch: native/, export pipeline behaviour

## Goal
Finish UX-video-efficiency-measure-b (its checkpoint 1 is done, commit 31b902fb): measure the 12 common Video jobs on the old flow and the current build and show >=25% fewer clicks, or list each miss with its reason.

## Manager decisions (already made)
- Old flow = commit 8cf4b644^ in a separate git worktree under %TEMP% (never the main checkout `..\montage-maker`, never stable data); link/install node_modules, `npm run build`, run the same counter with cwd = that worktree, remove the worktree afterwards.
- The harness now opens projects through the compact header: button[aria-label="Menu"] > File > Openâ€¦ (fresh.mjs `openByMenu`). Keep that.
- Current measurements (cp1 run): job 4 = 2, job 5 = 2, job 12 = 2 measured; 8 = 2 and 9 = 3 measured on image clips; job 7 "Add title" not reachable (Text panel button not found by the counter), job 6 (transition chips not found), job 10 (Music panel, no tracks), job 11 (image clips have no Volume) need the video+music fixture; 1, 2, 3 by definition.

## Checkpoints
2. Fixture: licence-clean video clip with audio and a music track with beats, generated with the bundled ffmpeg from lavfi sources, so jobs 6, 8, 9, 10, 11 are reachable; make job 7 reachable (add `data-testid` to Text panel "Add title"). Counter targets stable test ids, not text. Done when each reports `measured`.
3. Baseline on the old-flow worktree, all 12 jobs. Done when the old-build results JSON exists.
4. Table old / new / change for all 12 in docs/spec/2026-11-07-video-ux-efficiency.md section 10. If overall < 25% fewer, change layouts/shortcuts/defaults for the worst jobs (no feature removed; reachability test passes) and re-measure, or list each miss with its reason.
5. Report planning/reports/UX-video-efficiency-measure-c.md with the final table; Status: done. Commit each checkpoint, subject ending `(Claude)`.


Manager note 2026-11-07 11:16 PT: BASELINE SOURCE: use the released build archive dist-dev/"Montage Maker Dev 1.6.7 win-x64.zip" - extract it to a temp folder (e.g. %TEMP%\mm-1.6.7, via an npm/node script or the hw.ps1 check, unattended-safe) and launch that exe with the click-counter harness (Playwright electron executablePath) for the old-flow numbers. No git worktree needed. Use a fresh user-data dir for each run. Then build the fixture, measure all 12 jobs on both builds and write the table. This is the last measure slice; leftovers go to queue/3435h5 under "Hand-off from video efficiency measure".


Manager CORRECTION 2026-11-07 11:18 PT: the "1.6.7" zip in dist-dev was rebuilt today at 10:43 PT from current code (the version is not bumped yet), so it is NOT a baseline. Use dist-dev/"Montage Maker Dev 1.6.6 win-x64.zip" (built 2026-11-06 22:38 PT, before all 1.6.8 UI work) as the old-flow baseline and say so in the table header. If the tag v1.6.7 release asset can be fetched by an allowed command, prefer it; otherwise 1.6.6 is acceptable.
