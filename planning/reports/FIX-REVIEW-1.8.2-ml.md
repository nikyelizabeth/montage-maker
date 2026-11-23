# FIX-REVIEW-1.8.2-ml
Agent: Claude
Result: done

Fixes for planning/reports/REVIEW-1.8.2.md (one round).

| Finding | Fix |
|---|---|
| M1 ingest:run trusts renderer paths | New `src/main/ingest/grants.ts` (`PathGrants`). `ingest:pick` records the picked source/destination in main; `ingest:run` refuses (as a refused report, nothing copied) any source/destination not picked this session. Decoy and protected rules unchanged. |
| L1 eject any drive | `ejectAfterVerify` now also requires a removable drive (`windowsIsRemovable`, Win32_LogicalDisk DriveType 2, unknown = no); fixed disks get a clear message and the ejector is never called. Custom ejectors (tests/harness hook) skip the check. |
| L2 conform state outlives library | `pendingConform`/`lastConform` carry the `LibraryStore` they were made in; `dropStaleConform` clears them in preview/apply/undo when the library differs or is closed. |
| L3 skipped folders silent | `scanOriginals` takes optional `stats.skippedFolders`; preview report appends `skippedNote(n)` (new, `src/shared/ingest/conform.ts`). |

Touched: src/main/ingest/{ipc,eject,conform,grants}.ts, src/main/library/service.ts (conform section), src/shared/ingest/conform.ts, test/ingest-review-fixes.test.ts (new), docs/MAP.md regenerated.

Tests (real output):
- `test/ingest-review-fixes.test.ts test/ingest-offload.test.ts test/ingest-conform-main.test.ts test/ingest-conform.test.ts`: tests 26, pass 26, fail 0.
- `npm run typecheck`: clean.
- `npm test`: tests 7119, pass 7107, fail 0, skipped 12.

Not done / deviations: L2 has no direct unit test (service.ts cannot be imported under the test hooks; it needs electron workers); the logic is a three-line identity comparison. No in-app harness run (no UI change).
Follow-ups: none.
