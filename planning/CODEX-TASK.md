## STATE (updated 2026-11-11 by Claude)
Last commit: see git log (FIX-work-root-shared-across-instances)
Done: cp1, cp2, cp3
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Agents: claude
Id: FIX-work-root-shared-across-instances
Release: 1.6.11
Lane: A
Size: small
Depends: none
Owns: src/main/work.ts, test/workRoot*.test.ts (new), planning/reports
Must-not-touch: render cache location and keys, protected/private render folders (privateRender.ts rules), export defaults, stable 1.2.0 data

# Goal
Found in 3514na (PERF-export-picture-stream-cache-remux) cp5: an in-app export failed with
`ENOENT ... %TEMP%\montage-maker-work-dev\render-3kQNn5\lane_0_0.txt` (the job's own work folder disappeared mid-export).
`cleanStaleWork()` (src/main/work.ts) runs at app start-up and removes EVERY `render-*` / `sample-*` / `split-subs-*` folder under
`workRoot()` = `%TEMP%\<workFolderName(WORK_FOLDER)>`. That root is shared by every app instance of the same channel and profile role,
including harness instances with their own `MONTAGE_USER_DATA` (other lane's checks, a second dev instance). So starting one instance
deletes the running export's work folder in another. A retry of the same check passed, which fits another instance starting meanwhile.

# Checkpoints
1. Reproduce (unit, no app): two fake work roots / a live-run marker; show that the start-up clean removes a folder that a running job still uses. Done when: a failing test exists for "a run folder in use by another live process is kept".
2. Fix (safest option): each run folder carries its owner (e.g. a `.owner` file with pid + process start time, or a lock held open while the job runs); `cleanStaleWork` removes only folders whose owner process is gone (or older than 24 h as today). Harness isolation alternative to consider and record: when `MONTAGE_USER_DATA` is set (tests/harness only) the work root lives under it. Text images of a crashed export are still removed at start-up. Done when: the test passes and existing tests for the work folder / crash clean-up pass unchanged.
3. `npm run typecheck`, the relevant tests, full `npm test` + `npm run build` before the last commit, MAP regenerated; report.

# Manager decisions (already made)
- Never weaken the crash clean-up of protected-content work (panel streams, sound, text images): a folder whose owner is gone is removed at once, as today.
- If ownership can't be determined, keep today's behaviour for folders older than 24 h and keep younger ones (data over delete).
