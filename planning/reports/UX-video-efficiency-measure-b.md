# UX-video-efficiency-measure-b

Agent: Claude
Result: partial (follow-up: planning/queue/3435h4c-UX-video-efficiency-measure-c.md)

## What / why
Checkpoint 1: `openByMenu` in planning/app/checks/lib/fresh.mjs looked for a "File"/"Project" button, but the header is now compact (hamburger `button[aria-label="Menu"]` > File > Open…). It now falls back to that path, so `makeProject` works again.

## Commit
31b902fb (also commits the restored planning/app/checks/ux-click-count.mjs, which was untracked).

## Test output (planning/hw.ps1 check planning/app/checks/ux-click-count.mjs)
- measured: job 4 Split = 2, job 5 Ripple delete = 2, job 8 Keyframe = 2, job 9 Colour/LUT = 3, job 12 Export = 2
- not reachable: job 7 Add title (Text panel button not found), job 11 Audio level (image clips have no Volume)
- probe only: job 6 Add transition, job 10 Music + beat sync
- by definition: jobs 1, 2, 3
- results written to planning/app/shots/ux-click-count-results.json.

## Not done
Checkpoints 2–5 (fixture, old-flow baseline worktree, table, final report) moved to the follow-up file. No UI code changed; no in-app screenshots taken.

## Deviations
None.
