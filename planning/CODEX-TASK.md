## STATE (updated 2026-11-10 by Claude)
Last commit: (this commit) UX-never-lose-work: audit + snapshots module + tests
Done: checkpoint 1 (audit), snapshots core of 4, file-level tests of 5 (report planning/reports/UX-never-lose-work.md)
Next action: continue with queue/3464b checkpoints (wire snapshots into writeProjectTo, IPC, panel, recovery banner).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: UX-never-lose-work
Release: 1.6.9
Lane: A
Size: large
Depends: none
Owns: src/main (project save/load, recovery), src/renderer (Home recovery banner, snapshots panel), test/
Must-not-touch: native/

## Goal
Owner 2026-11-07 (ADDENDUM-UX-QUALITY UQ-2). Nobody loses work. Extend any existing autosave rather than duplicating it.

## Checkpoints
1. Audit existing autosave/backup code for every app (video, music, combined, image, docs). Report table.
2. Autosave every N s (default 60, setting) to an atomic temp + rename; never blocks the UI; works for unsaved new projects.
3. Crash recovery: on next start, Home shows "We recovered <project>" with Open / Compare / Discard; recovered data never overwrites the original until the user chooses.
4. Snapshots: automatic (on save, hourly, before big operations) and manual named; snapshots panel with time, size, restore (restore makes a new snapshot first); retention setting.
5. Tests: kill-process during save, power-loss simulation (truncated file), disk full, read-only folder.
6. Report planning/reports/UX-never-lose-work.md, Status: done.


## Manager 2026-11-09 22:55
Held out of 1.6.9 per owner-approved replanning (Part A, A4). Re-placed by the M1 / Foundations Core plan (3464 autosave + crash recovery = Foundations Core P0).

## Manager 2026-11-09 23:00
Restored to the queue: owner revised direction (no 1.0 rush; private development continues with the full roadmap).

## Manager 2026-11-09 23:35 â€” Foundations Stage 1 (FC2) absorbed here
Also satisfy FC2 acceptance (planning/replan/proposed-tasks/promoted/FC2-crash-safe-save-recovery.md): kill during save / export / record / encryption migration -> no data loss; autosave restore opens last-good; crash snapshot listed in the recovery UI; never delete the last-good project; restore is copy-forward. Record the suite as release-gate evidence. Use synthetic test projects only (never the owner's real projects).

## Owner requirement 2026-11-09 23:37
Recovery always protects the LAST COMMITTED (last successful save) state â€” autosave/snapshots never overwrite it; and recovers COMPLETED recordings where feasible (a take whose recording finished, or the audio written up to the crash point, is kept and offered on restore, with a clear "recovered recording" label). Tests for both.
