# Report

Task: T21-rename-project · Result: done

## Changes
- `src/shared/projectName.ts` (new): `projectNameOf`, `projectNameProblem` (empty, `< > : " / \ | ? *`, control chars, trailing dot, Windows reserved names, >150 chars), `projectFileFor` (same folder, keeps `.montage.json`/`.json`), `freeProjectName` ("Name (2)", "(3)"…), `planRename` (same / case-only / move / refused + suggestion), `renamedRecent`.
- `src/shared/library.ts`: `renameUse()` moves recorded project uses (path + name) to the new file in every open index.
- `src/main/library/service.ts`: `renameProjectUse()`.
- `src/main/atomic.ts`: retrying rename split out as `renameRetrying()` (writeAtomic uses it).
- `src/main/index.ts`: save write path factored into `writeProjectTo()`; new IPC `project:rename(file, name, project, protection)`: validates, refuses a locked protected project, saves the project to its current file (existing atomic save, same newer-file refusal, protected stays encrypted), re-checks the target, then renames; updates the wipe index and Library uses. `project:save` takes an optional `name` used as the Save dialog's suggested file name.
- `src/preload/index.ts`: `api.project.rename`, `saveProject` `name` option.
- `src/renderer/src/store/project.ts`: `name` (unsaved project's name; reset on load/save), `setName()`.
- `src/renderer/src/App.tsx`: `renameProject()` (unsaved → `setName`; saved → IPC, `markSaved` to the new path so export settings follow, recent list entry replaced in place and moved to top, autosave written at once, notice); Project ▾ → Rename… (F2); shown name uses the suggested name when unsaved.
- `src/renderer/src/components/TopBar.tsx`: project name is a button; inline `NameEdit` (Enter keeps, Esc/click-away cancels, error popover with "Use “Name (2)”" button); F2 anywhere in the top bar (not in inputs); stays visible while editing on narrow windows; the "More" menu entry also opens it. Tooltip says rename again to undo.
- `src/renderer/src/styles.css`: name button / input / problem popover.
- `src/shared/helpTopics.ts`: Projects topic mentions Rename.
- `test/projectName.test.ts` (new): 6 tests (validation, file naming, rename plan incl. case-only and "Name (2)", recent list, Library uses, store suggested name).

## Commits
- `07d1c3d` Projects: rename from the top bar

## Checks
- `npm run typecheck`: clean.
- `npm test`: 438 tests, 438 pass, 0 fail.
- `npm run build`: ok.

## Deviations / open questions
- **Rename saves first.** Following "write via the existing atomic save, then rename", a rename of a saved project writes the current project to its file and then renames it, so unsaved changes are saved by a rename. A file from a newer version (read-only) can't be renamed for that reason (the save refusal message is shown).
- **Window title:** the window title is static ("Montage Maker") and never showed the project name, so nothing to update. Not added, since showing a protected project's name in the OS title/taskbar would leak it.
- **Export defaults:** no export default uses the project name today (default output name is `Montage_<date>`). The per-project export settings (kept by file path) follow the renamed file. Existing jobs keep their `projectFile` (old path) untouched.
- **Library uses** are moved in areas that are open; a locked protected area keeps the old entry until the project is saved/opened with it unlocked.
- The unsaved project's suggested name isn't part of the autosave, so it's lost if the app restarts before the first save.
- No review agent consulted (new IPC is small and reuses the save path); planner may want `senior-engineer` if it counts as a new IPC surface.

## In-app checks
- t21-01 taken name refused with “Taken (2)” offered, Trip file untouched: pass — `planning/app/shots/t21-01-taken.png`
- t21-02 Esc cancels (name unchanged), F2 from a focused top-bar button opens the editor: pass — `planning/app/shots/t21-02-esc.png`
- t21-03 Project ▾ → Rename… → “Beach”: Trip.montage.json gone, Beach.montage.json present, recent list has Beach first and no Trip, autosave filePath = Beach, tooltip says rename again to undo: pass — `planning/app/shots/t21-03-rename.png`
- t21-04 Open recent → Beach opens, Saved: pass — `planning/app/shots/t21-04-reopen.png`
- t21-05 New (unsaved) project renamed to “Draft idea”: name shown, no file written: pass — `planning/app/shots/t21-05-unsaved.png`

## Manual checks needed
- Rename a protected project (unlocked): file renamed, still asks for its password when reopened.
- With encryption on: renamed file stays app-encrypted.
- Save an unsaved, renamed project: Save dialog suggests “<name>.montage.json”.
- A project using Library items: the item's "used in" shows the new name.
- Look and feel of the inline editor and error popover.
