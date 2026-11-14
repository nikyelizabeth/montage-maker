# SEC-import-remove-original-limitations
Agent: Claude
Result: partial (checkpoints 1 and 3 done; checkpoint 2 UI check in all themes not run, follow-up 3600s3ia)

## What
Optional "Import and remove the original" (off by default) for Library imports that copy (normal and protected folders).
- `src/main/library/copy.ts`: `removeVerifiedOriginal` re-stats and re-hashes the original and compares size + SHA-256 with what the verified copy recorded; only then trash (Recycle Bin via `shell.trashItem`) or delete. Any mismatch, error or trash refusal keeps the original.
- `src/main/library/service.ts`: `startImport(..., removeOriginal)`; removal runs only after the copy is verified, listed and the index saved (forced save); refused unless `how === 'copy'`; duplicates skipped are never removed; counts in `ImportProgress.originalsRemoved/originalsKept` (`src/shared/library.ts`).
- IPC `library:import` and preload take an optional 6th argument (validated to off/trash/delete in main).
- `LibraryView.tsx` ImportDialog: "Originals" box with checkbox, Recycle Bin / Delete choice, warning (normal delete, may be recoverable on SSDs, BitLocker/device encryption advice).
- `docs/SECURITY.md`: limits 1 and 3 rewritten to what shipped (limit 2 already rewritten by cp3/cp4). Help page `docs/help/library/import-and-remove-original.md`.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/library-remove-original.test.ts`: tests 5, pass 5, fail 0 (includes: failed verify keeps the original; size mismatch; missing file; refused trash).
- `test/library-ui.test.ts` + `test/library-protect.test.ts`: tests 14, pass 14, fail 0.
- `npm run typecheck`: clean. `npm run lint:boundaries`: warnings only, none from touched files.
- Full `npm test` / build not run (not the last commit of a stage in this session).

## Not done
- Checkpoint 2 "UI check in all themes" and screenshots: not run. Follow-up queued: `planning/queue/3600s3ia-SEC-import-remove-original-ui-check.md`.
- Service-level integration test of `startImport` with removal (needs Electron `app`/keyring); the removal helper is unit tested.

## Deviations
None. Codex decision: removal is refused (error) for `reference` imports instead of silently ignored, safest.
