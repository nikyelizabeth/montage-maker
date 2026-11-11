# UIREVIEW-UX-export-normal-and-advanced-build

Agent: claude-opus
Result: waiting
Verdict: none (nothing built to review)

## Why waiting
- Depends: `UX-export-normal-and-advanced-build` is NOT done. Its file `planning/queue/3511c-UX-export-normal-and-advanced-build.md` is still `Status: queued` (its own Depends need a PASS in `planning/mockups/export-normal-advanced/SIGNOFF.md`).
- Last commit 88996345 says "UI build stays queue/3511c": only `src/shared/exportGoals.ts` + backend wiring landed; the Export window Normal/Advanced views are not in the renderer (Grep `src/renderer` for `exportView|ExportView|NormalView|goal-card`: no files).
- The evidence the task names, `planning/reports/UX-export-normal-and-advanced-build.md`, does not exist. Shooting the current (old) dialog would review the wrong screen, so no shots were taken.

## Journey status
Unchanged (review-only task, no product change).

## Next
Re-run this review after 3511c lands with its shots report. No fix task queued (nothing to fix yet). Per CURRENT-RULES, a second `waiting` moves this task to queue-hold; the manager re-queues it when 3511c is done.

## Session 2 (2026-11-11, claude-opus): still waiting
- `planning/queue/3511c-UX-export-normal-and-advanced-build.md` line 3: `Status: queued` (unchanged).
- `planning/reports/UX-export-normal-and-advanced-build.md`: still does not exist (Glob: no files).
- This is the second `waiting` on this task: per CURRENT-RULES (manager 2026-11-10 12:18) the runner moves it to queue-hold; the manager re-queues it once 3511c is done.

## Dirty paths on entry (not committed by this task)
Many planning/ paths were already modified/deleted in the worktree (shots, reports, CODEX-TASK-C, CURRENT-RULES etc.); left untouched.
