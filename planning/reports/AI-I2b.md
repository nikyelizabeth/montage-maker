# Report

Task: AI-I2b · Result: done

## Changes
- `src/main/scheduler.ts`: new `index` lane (cap 1, label "analysing media"); `analyse.ts` uses it instead of `probe`.
- `src/main/library/commit.ts` (new): `CommitGuard` / `indexGuard`, ticket + commit-if-still-unlocked-and-unchanged helper (for E2 too).
- `src/main/library/indexer.ts`: `indexAsset` writes through the guard (returns `'changed'` if refused); `pickIndex` skips protected areas when locked or when `indexProtected` is off.
- `src/main/library/indexCounts.ts` (new, pure): `counts` leaves locked areas out entirely, ignores waiting protected items when protected indexing is off.
- `src/main/library/prepare.ts`: `pauseReason` includes `'bench'`; `indexProtected` config + `setIndexProtected`; `indexStatus(hidden)`; wake registration; guard invalidated on `resetAnalysis` / `stopPreparation`; `'changed'` handling.
- `src/main/library/service.ts`: `setIndexWake` / `requestIndexing` wake trigger; `runOp` invalidates removed ids; default `PrepStatus` has `indexProtected`.
- `src/main/library/protect.ts`: invalidate on lock, wake on unlock. `transfer.ts`: uses `dropDerived`, invalidates the old id, wakes.
- `src/shared/library.ts`: `DERIVED_ON_TRANSFER` / `dropDerived`; `PrepStatus.paused` gains `'bench'`, `indexProtected`.
- `src/main/index.ts`: `measuringSpeed` (benchmark/estimator/sampling) -> pause reason `bench`; channels renamed `library:indexSetEnabled|indexSetProtected|indexStatus|indexAnalyseNow|indexClear`; `settings:set` keeps `indexing`/`indexProtected` from main; `indexProtected` passed to `configurePreparation`.
- `src/preload/index.ts`: new channel names, `setIndexProtected`, `indexStatus` (renderer API names otherwise unchanged).
- UI: `StorageDialog.tsx` checkbox "Also analyse items in protected folders"; `LibraryView.tsx` status line for `bench`.
- `test/index-plumbing.test.ts` (new, 6 tests); HANDOFF, CHECKLIST, plan "Changes during build".

## Commits
6721c1c AI: I2b: indexing plumbing (index lane, bench pause, wake, commit guard, protected setting)

## Checks
- `npm run typecheck`: clean.
- `test/index-plumbing.test.ts` 6/6, `test/mediaIndex.test.ts` + `test/ai-settings.test.ts` 18/18 pass.
- Full `npm test` / `npm run build` not run (not a stage-end task).

## Deviations / open questions
- No Off/Basic/Smart selector in the UI: kept On/Off (Smart belongs to the model flow) plus the protected checkbox. Noted in the plan.
- "Analysis follows the asset": transfer already dropped `analysis`; I2b made it a tested helper and added the commit guard. Trash/remove take analysis with the asset (it is a field of it).
- Vector handling on protect/move/trash is M2/E2a, not here.

## In-app checks
none (checkbox and bench status line not exercised in the running app; kept to minimal checks per CLAUDE.md).

## Manual checks needed
- Storage and cache > Library: the new checkbox toggles and persists across restart; it is greyed out when analysis is off.
- With protected folders: turning the checkbox off stops analysis of protected items; unlocking a folder resumes analysis of its waiting items.
- Library status line shows "Waiting while speed is measured" during a benchmark/estimate.
