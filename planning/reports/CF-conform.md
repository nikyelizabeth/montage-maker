# CF-conform (offline-to-online conform) — partial

Agent: Claude
Result: partial

## Done
- Pure matcher `src/shared/ingest/conform.ts` (hash, reel+TC, name; refuses ambiguous/missing/mismatch), 11 tests.
- Main side `src/main/ingest/conform.ts`: `scanOriginals`, `offlineFromAsset`, `applyConform` (all-or-nothing, exact undo), 2 tests.
- Library service `conformPreview` / `conformApply` / `conformUndo` (`src/main/library/service.ts`); IPC `library:conformPreview|Apply|Undo`; the folder is always chosen through the native dialog, the renderer passes no path. Saves through `saveChanged`, so protected areas stay encrypted. Source files are never moved, written or deleted.
- UI: `ConformDialog.tsx`, Library bar buttons "Conform to originals…" and "Undo conform", command `library.conform` (Ctrl K). Held from automation, listed in the command map doc, shortcut snapshot and UI inventory fixtures updated.

## Evidence
- `npm run typecheck`: clean.
- `test/ingest-conform.test.ts` + `test/ingest-conform-main.test.ts`: 13 pass, 0 fail.
- `commands`, `commandSearch`, `shortcutSnapshot`, `uiReachability`, `automation` tests: pass after the fixture updates (shortcutSnapshot + uiReachability + commandSearch: 19/19).

## Not done
- Harness check and Quick/Standard/Pro screenshots (`planning/app/shots/cf-conform-*`): needs a native folder-dialog test hook. Not run, so no screenshot claims.
- Full `npm test` and `npm run build`: not run this session.
- PF2-3 ledger gap not yet closed; the task stays `Status: ready`.
- Service-level test for `conformPreview`/`conformApply` against a real library store.

Follow-up: none queued; the task continues from STATE in CODEX-TASK.md.
