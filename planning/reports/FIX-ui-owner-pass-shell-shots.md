# FIX-ui-owner-pass-shell-shots
Agent: claude
Result: done

## What
New one-off harness check `planning/app/checks/owner-pass-shell.mjs` (isolated data) shot Home, Library, Jobs and Export > Advanced in Mirage and Light at 1366x768 and 2560x1440 (16 shots, `planning/app/shots/owner-pass-shell-<screen>-<theme>-<size>.png`). Run: `npm run build` (ok) then `hw.ps1 check planning/app/checks/owner-pass-shell.mjs` (all steps returned true: library, jobs, exportOpen, exportAdvanced).

## Shots read
| Screen | Result |
|---|---|
| Home 1366 Mirage | Storage row shows labelled "Preview copies 0 B / Cache 0 B / Old renders 0 B" (no lone "0 B"); folder/week text fine; no coverage chip because fresh data has no gaps |
| Jobs 1366 Mirage | Header wraps into two rows (queue/performance row, then jobs-finish row); disabled "Hide app" and "Archive all finished" readable |
| Export Advanced 1366 Light | Format rows readable, descriptions aligned, no tooltip covering rows |
| Library 2560 Light | Empty-state card centred, readable (fresh data has no exports, so the Finished exports count is not exercised) |

No CSS defect found; no source change. Not exercised with fresh data: the neutral coverage chip (`tone-info`) and the Finished exports count (needs media/exports in the profile). Checkpoint 3 (poster frame for Continue card) is optional and was not done.

## Tests
No source/UI code changed, so the qaUi gate was not rerun. Build: ok.
