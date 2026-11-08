Task: NOTES-project-notes · Result: partial (code, tests and commit done; in-app checks not run)

Changes:
- `src/shared/montage/notes.ts` (new): `NOTES_MAX` = 200,000 characters, `cleanNotes`, `notesSummary`.
- `src/shared/types.ts`, `src/shared/montage/migrate.ts`: `Project.notes?: string` (plain string); kept on load only when non-empty, so old projects have no field and save unchanged.
- `src/shared/oplayer/defs.ts`: `project.notes.set` operation (undo/redo; assistant source always needs approval). `plan.ts`: a batch holding only that op may carry the full text (the general 64 KB batch cap would have refused notes over about 64 KB).
- `src/renderer/src/store/notesEdits.ts` (new): `setNotes`, one `store.edit` per typing burst (coalesced).
- `src/renderer/src/components/NotesPanel.tsx` (new) and `montageSections.tsx`: "Notes" Inspector section (summary is only "N characters", never the text). Registered in `inspector.ts` (General category, reachable for every selection), `AdvancedView.tsx`, `ViewPanels.tsx`, `workspace.ts`. Copy and "Save as .txt…" buttons; a protected project asks for confirmation first (copy and .txt are not encrypted).
- `src/shared/commands.ts`, `App.tsx`, `menuItems.ts`, `docs/spec/2026-11-03-ui-command-map.md`: Command Search entry `section.notes` "Project notes".
- `src/preload/index.ts`, `src/main/index.ts`: `notes:saveText` save-dialog IPC (editor window only, capped at 200,000 characters).
- Tests: `test/notes.test.ts` (new), `test/inspector.test.ts` (notes treated as a new section, like exportSummary, and asserted reachable).
- `planning/queue/3098-prep-1.6.3.md`: release note added.

Commits: 28d7cdc Project: notes saved with the project

Checks: `npm run typecheck` clean. `test/notes.test.ts` 5/5. Full `npm test`: 1751 tests, 1750 pass, 0 fail. `npm run build` succeeded. (An earlier full run failed on `commands.test.ts` (command map doc) and `inspector.test.ts` (section inventory); both fixed.)
- notes.test.ts covers: set/clear/undo and assistant approval, size cap, round trip, old project (no notes field, JSON identical after load), protected project (the sealed file and sealed autosave contain no plaintext and decrypt back), and a source scan that only the notes code reads `project.notes`.

Agent findings: none consulted.

Deviations / open questions:
- The protected-project test uses `sealProject`/`openEnvelope` (the code `writeProtectedProject` and `writeSession` use) with a random key. It does not run the real keyring or write files; the main-process write path was not changed. Backups, recents and the search index were checked by the source scan (nothing else reads the field), not by grepping written files.
- Raised the batch size limit only for a single `project.notes.set` op (plan.ts), because otherwise notes over about 64 KB could not be saved.
- The assistant can set the notes but has no read-back path (as with markers).

In-app checks: none run (type notes, save, reopen, lock/unlock a protected project were not scripted in this run).

Manual checks needed: open Properties > Notes (or Command Search "Project notes"), type, Ctrl+Z, save, reopen; in a protected project lock/unlock and confirm the notes return; try Copy and Save as .txt (confirmation shown for a protected project); confirm nothing about the notes shows in Home or recents.
