# R12b-burn-data-disc-b — Burn to disc dialog

Agent: claude-opus
Result: done
Release: 1.6.12 · Lane A · Size small

## What and why
The data disc burner service (parent R12b-burn-data-disc, 63fcb46eb) had no UI. This task makes it reachable:
**File › Export › Burn to disc…** in every studio (command `file.burnDataDisc`, Ctrl K finds it).

- **IPC** (`src/main/burnDataDiscIpcCore.ts`, no Electron import so it is unit-tested; `src/main/burnDataDiscIpc.ts` wires Electron dialogs; one register call in `src/main/index.ts`): `disc:data:add` / `plan` / `drives` / `saveIso` / `burn` / `cancel`, progress events `disc:data:burnEvent` to the sender. File, folder and save dialogs run in main; the window only gets opaque tokens (UUIDs, 500 max, session only). Editor window only (IPC registry default delivery). Save ISO and Burn are refused while a protected project is active (same rule/function as `music:cd:*`: `activeAudioProtectionDomain()`), re-checked after the modal save dialog. ISO is written CreateNew: an existing file is never replaced (checked before writing, reported in plain words). One burn at a time; cancel only before writing (the shared runner ignores abort once writing).
- **Preload** `api.dataDisc` (+ renderer store wrapper `store/burnDataDisc.ts`).
- **Dialog** `components/burnDataDiscDialog.tsx`: item list (name, Folder badge + file count, size, remove), disc label with "Written as …", size bar vs the inserted blank disc's free space or the smallest fitting disc + file systems, problems/warnings notice, writer picker with media state + free space + refresh, Save ISO…, Burn (enabled only for a data-capable writer with a blank disc and a plan that fits), progress + Cancel (disabled once writing), done/error notice. Shared ui components only (Dialog, Button, IconButton, TextField, Select, Badge, Notice, ProgressBar); no raw controls or colours.
- **Help** `docs/help/video/burn-data-disc.md`: "Not in the menus yet" note removed, menu path + steps + 2 real harness shots; COVERAGE row updated; offline help regenerated.

## Commits
- a7fd85b cp1 IPC + preload + IPC test
- 8fac354ed cp2 dialog + command/menu + fixtures + harness + shots
- (final) cp3 help + COVERAGE + offline help + report

## Tests (real output)
- `test/burnDataDiscIpc.test.ts` 4/4 pass (tokens never carry paths, unknown/raw-path tokens refused, protected refusal incl. after the save dialog, no replace, progress relay, one burn at a time, cancel aborts).
- shortcutSnapshot / uiReachability / studioNav / automation: 46/46 pass (fixtures regenerated for the new command; `file.burnDataDisc` is NOT in the automation allow-list).
- secHardening + secretStringAllowlist 11/11 pass (preload changed).
- `npm run typecheck` clean; `npm run lint:boundaries` ratchet ok (only pre-existing warnings); `npm run build` ok.
- Harness `planning/app/checks/r12b-burn-data-disc.mjs` passAll: menuItem, empty, items, sizeBar ("2.3 MB of 703 MB (smallest disc: CD (700 MB)) · ISO 9660 + Joliet + UDF"), saveEnabled, saved ("ISO image saved: Mirage Show.iso (1.4 MB)"), isoReadBack (real IMAPI2 image 1,507,328 bytes: PVD CD001 volume id MIRAGE_SHOW, Joliet SVD type 2, UDF BEA01/NSR02/TEA01, both files' marker bytes found), noReplace (second save → "A file with that name already exists…", size unchanged), noDriveNoBurn ("No disc writer found", Burn disabled), fits, shots, noErrors.
- Full `npm test`, first run: 5731 tests, 5719 pass, 2 fail, 10 skip. Verbatim failures: `test\commands.test.ts:200 ✖ the command map document lists every command id — AssertionError: file.burnDataDisc missing from the command map` and `test\windows.test.ts:100 ✖ only ipcGuard touches ipcMain, creates windows or sends to a window directly — AssertionError: src/main/burnDataDiscIpcCore.ts uses ipcMain; use guardedHandle/guardedOn` (the word appeared only in a code comment). Fixes: added a row to docs/spec/2026-11-03-ui-command-map.md and reworded the comment. Re-ran the failing files: commands + windows + burnDataDiscIpc 51/51 pass.
- Full `npm test`, final run: 5731 tests, 5721 pass, 0 fail, 10 skip. `npm run build` ok after the help regeneration; typecheck clean.
- Opt-in `npm run test:imapi2` not re-run: burnDataDisc.ts is unchanged, and the harness built a real IMAPI2 ISO and read it back.

## Screenshots
planning/app/shots/r12b-burn-data-disc-empty-mirage-1366x768.png, r12b-burn-data-disc-ready-{mirage,light,hc}-1366x768.png; help copies docs/help/video/images/burn-data-disc-{ready,empty}.png.

## UI self-review
Compared with the Audio CD dialog (the pattern this task names; no separate mockup exists for this dialog).

| Aspect | Audio CD dialog | Burn to disc | Note |
| --- | --- | --- | --- |
| Shell | Dialog L, actions bottom right, Close ghost | same | consistent |
| Adding | "Add tracks…" right of the list header | "Add files…" / "Add folder…" right of the label field | label + add on one row saves height at 1366x768 |
| List | numbered rows with fields | name, Folder badge, size, × remove | no ordering (each item lands at the disc root, order is irrelevant) |
| Size | badge with total time | badge with count · size + text line + ProgressBar | at tiny selections the bar fill is almost invisible (0.3 %); the text line carries the numbers, so colour/fill is never the only signal |
| Writer | Select + ⟳ | same, plus free space for blank discs | consistent |
| Progress | hint + ProgressBar + Cancel while preparing | same; Cancel shown disabled once writing | clearer than hiding it |
| Themes | mirage/light/hc | mirage/light/hc checked | HC shot shows the stronger borders; nothing clipped; no horizontal scroll (harness `fits`) |

No critical issues found. Minor: the empty-state hint is a sentence in the dialog (same as Audio CD's `cd-empty` hint); left as is for consistency.

## Decisions
- Owns deviations (needed to make the dialog reachable, all additive one-liners): `src/shared/commands.ts` (def), `src/shared/menuModel.ts` (File › Export entry), `src/shared/commandOrganisation.ts` (tier), `src/renderer/src/store/menuItems.ts` (APP_COMMAND_IDS), `src/renderer/src/App.tsx` (state + handler + mount), `src/renderer/src/store/burnDataDisc.ts` (store wrapper; the view never calls IPC), `docs/spec/2026-11-03-ui-command-map.md` (one row, required by commands.test), test fixtures `shortcut-snapshot.json` / `ui-feature-inventory.json` and the generated `planning/reports/UI-FEATURE-INVENTORY.md` / `planning/design/UX-ORGANISATION-MAP.md`.
- Dialog file at `components/burnDataDiscDialog.tsx` (there is no `components/video/` folder; matches the Owns glob).
- Available in every studio, no feature flag (task: "all studios"); Windows-only service refuses elsewhere.
- Plan reply gained `capacityBytes` so the renderer does not duplicate the disc size table.
- Save ISO refuses an existing target instead of relying on the script's CreateNew error (clear message, nothing touched).

## Automation allow-list
No id added to docs/automation/exposed-commands.json.

## Re-promotion check (2026-11-21, Agent: claude-opus)
Promoted again although cp1-cp3 were already committed (a7fd85b18, 8fac354ed, 43ef9aea6). Re-ran `node --import ./test/ts-hooks.mjs --test test/burnDataDisc.test.ts test/burnDataDiscIpc.test.ts` on HEAD 14f9ac38f: tests 12, pass 11, fail 0, skipped 1 (opt-in real IMAPI2). No code change; Status set to done again. Result: done.

## Follow-ups
None required. Real-disc burning stays untested here (no optical drive), as recorded in the help page and COVERAGE.
