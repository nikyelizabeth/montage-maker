Task: T20-jobs-archive-and-cleanup · Result: done

## Changes
- `src/shared/jobCleanup.ts` (new, pure): the rules for archiving (`setArchived`, `isEnded`), bulk selection (`bulkTargets`, `finishedInList`), the Archive view (`archiveView`: word search, newest/oldest by end time) and the delete plan (`planOutputDeletion`), plus `deleteSummary` and `formatBytes`.
- `src/main/jobCleanup.ts` (new): `outputDeletionPlan` (stats files, finds the Library item behind each delivered output) and `deleteJobOutputs`. It takes Library items out through the Library's own `runOp({op:'remove'})` first (copies inside the Library go to its Removed folder), then moves files with `shell.trashItem`. A file is deleted for good only if the user agreed to that exact path after the Recycle Bin refused it. The plan is always recomputed from the job records, never taken from paths the window sends.
- `src/main/jobs.ts`:
  - Records get `archivedAt` and `outputsDeletedAt` (both additive). Sealed records of protected projects are untouched: `forDisk` still seals them.
  - Summaries carry `archivedAt`, `outputsDeletedAt` and `projectLocked`.
  - New functions: `removeJobs`, `archiveJobs`, `archiveAllFinished`, `clearArchive`, `recordedOutputs`, `markOutputsDeleted`.
  - Retry and Resume clear `archivedAt`.
  - `jobOutputs` and summary outputs are empty once outputs were deleted.
  - `save()`: finished jobs beyond 50 in the list now move to the Archive instead of being dropped, and the Archive keeps the latest 500. Dropped records also clean up their temporary Library folder.
- `src/main/library/outputs.ts`: `outputLibraryItem(file, ref, domain, since)`. It returns only the item made from that very file: a reference to it, or a job copy with the file's name imported after the job was queued. Otherwise it returns `locked` or null.
- `src/shared/jobs.ts`: the new record and summary fields.
- `src/main/index.ts`, `src/preload/index.ts`: IPC `jobs:removeMany/archive/archiveAllFinished/clearArchive/deletePlan/deleteOutputs`. IDs and paths are validated as string lists.
- `src/renderer/src/components/JobsPanel.tsx`:
  - Views: Jobs / Archive (n).
  - Archive all finished, or Clear archive in the Archive view.
  - The Archive view has search and sort.
  - Select all and a per-row checkbox (ended jobs only).
  - The bulk bar has Archive / Restore selected, Remove selected from list, Delete output files of selected… and Clear selection.
  - Row actions: Archive / Restore to list, Delete output files… (disabled with an explanation for locked projects), plus the existing Remove from list and Open folder.
  - Rows show notes for locked projects, archived jobs and deleted outputs.
  - Retry, Add to project and Use in montage are hidden once outputs are deleted.
- `src/renderer/src/components/JobsCleanup.tsx` (new):
  - `ConfirmDialog` asks once per bulk action, with counts.
  - `DeleteOutputsDialog` lists the files with their total size, the Library items, missing files, locked items and skipped jobs. Its second step asks "Delete permanently?" when the Recycle Bin isn't available.
  - Both are in-app modals, not `window.confirm`.
- `src/renderer/src/styles.css`: styles for the views, bulk bar, selected rows and the file list.
- `src/shared/helpTopics.ts`: new "Archive and cleanup" section in the export/jobs topic, with keywords. `src/shared/tours.ts`: the Jobs tour step mentions Archive and Delete output files.
- `test/jobCleanup.test.ts` (new, 5 tests):
  - archive state transitions;
  - bulk selection rules for every action, including active, archived and locked jobs;
  - the Archive view's search and sort;
  - the delete plan: duplicates across jobs, missing files skipped, Library-owned outputs routed to the Library remove, Library-only outputs not reported missing, locked Library items, skipped jobs;
  - summary wording and sizes.

## Commits
- `5e38159` Jobs: archive, per-job and bulk cleanup of jobs and output files

## Checks
- `npm run typecheck`: clean.
- `npm test`: 432/432 pass, 0 fail (includes the 5 new tests and `test/help.test.ts`).
- `npm run build`: succeeds.

## Agent findings
`qa-engineer` was consulted before the commit, because the change touches jobs (a CLAUDE.md trigger). Its verdict was "fix blockers first". What was done with each finding:
- **Accepted and fixed:**
  - An archived failed job that was retried stayed hidden in the Archive. Retry and Resume now clear `archivedAt`.
  - The permanent-delete pass could `rm` any file whose trash failed. It now deletes only the exact paths the user agreed to, and the second step's summary no longer counts the first step's files as "already gone".
  - A Library copy was matched only by name. It also has to have been imported after the job was queued now, so an earlier export's copy that the Library de-duplicated onto isn't removed.
  - Records dropped by the 500 cap now clean up their temporary folder.
  - Jobs whose outputs were already deleted are skipped by later plans.
- **Rejected, with explanation added:** "A locked Library item means its file shouldn't be trashed." Only encrypted copies can be locked, because outputs become references only in unencrypted folders. The kept plain file is separate, so trashing it doesn't break the Library. The code comment and the dialog wording now say so.
- **Deferred (not unit-tested):**
  - Retry clearing `archivedAt`, and the overflow / 500-cap behaviour of `save()`. Both are in `main/jobs.ts`, which the test setup doesn't load.
  - Residual risk: two jobs queued at about the same time whose identical outputs have the same file name could still be matched to one copy.

## Deviations / open questions
- **HANDOFF and CHECKLIST were not updated.** TASK.md doesn't say this completes a checklist step, so this follows `next.md`. The QA findings above may belong in HANDOFF's Verification log / Unresolved issues; that's for the planner to decide.
- **Behaviour change:** before, finished jobs beyond 50 were silently dropped from `jobs.json`. Now they move to the Archive, which is capped at 500. Without this, restoring many archived jobs would have deleted records on the next save. The help text mentions it.
- **No ⋯ menu on rows:** the per-job actions are buttons in the row's action bar, as the existing actions were.
- **Neutral labels:** job titles were already neutral ("Montage video", …). A locked project's jobs now also say "Export of a project with its own password (locked)…", and deleting their outputs is refused until the project is unlocked. This is enforced in main, not just in the UI.
- **Test instance side effect:** saving trimmed one old finished job record (the cap that existed before this change). The test instance now has 53 job records.

## In-app checks
All ran on the isolated test instance (`%TEMP%\mm-c\data`). Four tiny exports were made through the Export dialog; they were added to the Library as references by default.
- `t20-02-export`: tiny exports through the Export dialog — **pass**. Screenshots: `planning/app/shots/t20-02-export.png`, `t20-02b-export.png`, `t20-09a-export.png`, `t20-09b-export.png`.
- `t20-03-archive`: archive from the row, gone from the list, shown in Archive (1), search hides and finds it, Restore to list, archive again — **pass**. `planning/app/shots/t20-03-archive.png`
- `t20-04-delete-dialog`: dialog lists the file path, 246 KB and "1 Library item… removed from the Library first" — **pass**. `planning/app/shots/t20-04-delete-dialog.png`
- `t20-05-delete-run`: Move to Recycle Bin gave "1 file moved to the Recycle Bin · 1 item removed from the Library."; the file is gone from the folder; the job shows "Output files deleted…" with no Play button — **pass**. `planning/app/shots/t20-05-delete-run.png`
- `t20-06-bulk`: tick a job → "1 job selected" bulk bar → Delete output files of selected… with count and size — **pass**. `planning/app/shots/t20-06-bulk.png`
- `t20-07-bulk-run`: **pass**, though the script itself reported fail.
  - Bulk delete moved the file and cleared the selection.
  - Archive all finished asked once ("Move 49 … jobs"), and the list was left empty.
  - The script's expected counts (51/52) were wrong because the existing 50-job cap had already trimmed one old record. That trim is what led to the overflow-to-Archive change.
  - Screenshot: `planning/app/shots/t20-07-bulk-run.png`
- `t20-08-restore`: after an app restart, the 50 archived jobs and the deleted-outputs note had persisted. Select all → Restore selected ("Put 50 jobs back…") gave Archive (0) and 50 in the list — **pass**. `planning/app/shots/t20-08-restore.png`
- `t20-09-dedupe`: two identical exports that the Library matched to one item. Deleting the second job's outputs trashed only its file and left the first job's Library item — **pass**. `planning/app/shots/t20-09-dedupe.png`. This check called the IPC directly rather than clicking through the UI.
- `t20-10-after-qa`: per-row delete after the QA fixes: own Library item removed, file to the Recycle Bin, and a repeat plan is empty — **pass**. `planning/app/shots/t20-10-after-qa.png`

## Manual checks needed
- Open the Windows Recycle Bin and confirm the deleted test exports (`Montage_2026-11-01_22-35-19.mp4`, `…22-35-33.mp4`, `…22-37-59.mp4`, `…22-38-03.mp4`, from `%TEMP%\mm-c\t16-2\out`) are there and can be restored. The harness can't list the Recycle Bin (that command isn't permitted). `trashItem` reported success and the files are gone from the folder.
- A locked project with its own password: its export jobs show the locked note, and Delete output files… is disabled (in bulk the job is skipped with "its project is locked: unlock it first").
- An output in an encrypted Library folder: delete while unlocked removes the item (it goes to the Library's Removed folder). While locked, the dialog says the encrypted copy is left.
- The Recycle-Bin-unavailable path (output folder on a network or removable drive without a Recycle Bin): the second prompt lists the files, and only those are deleted permanently after "Delete permanently".
- Retry a failed job from the Archive: it returns to the main list.
- How the Jobs tab feels with many jobs (bulk bar, row buttons).
