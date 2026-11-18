# FEATURE-builtin-fx-presets-ipc
Agent: claude-opus
Result: done

Journey status: no stage changed (IPC + bridge only; the preset menu is drawn by 3499uh UI-builtin-fx-editors).

## What / why
The renderer can now list, save, rename, delete, import and export built-in effect presets through IPC, so 3499uh only has to draw the menu.

Touched modules: src/main (insertPresets.ts, audioIpc.ts), src/preload (new insertPresets.ts + one line in index.ts), test/. Plugin presets, renderer, native untouched.

- `src/main/insertPresets.ts`: `registerInsertPresetIpc(handle, deps)` registers `insertPresets:list|save|rename|delete|import|export` (`INSERT_PRESET_CHANNELS`). Electron-free: the profile folder, data key, decoy/enabled checks, id generator and the two dialogs are injected.
  - list: factory presets (copies, read-only) + this profile's store via `loadInsertPresets` with its `state` (`ok|new|damaged|locked`).
  - save/rename/delete: payload shape-checked (body = object with string type, number mix, ≤32 number params; name string; id string ≤128), then the shared `addUserPreset/renameUserPreset/deleteUserPreset` (insertProblem rules, never clamped), then `saveInsertPresets`. Store changes run one at a time (read → change → write).
  - import: main-process open dialog (`.json`), `importInsertPresetFile`, stored as a new user preset (sealed on a protected profile). Locked: refused before the dialog.
  - export: refused on a protected profile **before** the save dialog opens; otherwise user or factory preset written by `exportInsertPresetFile`; suggested file name with reserved characters replaced.
  - Every reply is `{ ok, reason }` (cancelled dialog: `{ ok: false, reason: '', canceled: true }`); errors are caught, nothing throws to the renderer. Disabled build (no musicStudio/test hooks): refused.
- `src/main/audioIpc.ts`: wires it with `userDir()`, `{ encrypted: isEncrypted, key: getDataKey }` (same as plugin presets), `inDecoy`, `u-<uuid>` ids, and parented open/save dialogs.
- `src/preload/insertPresets.ts`: typed `insertPresetBridge(invoke)` with exactly `list, save, rename, remove, importFile, exportFile` (type-only imports); exposed as `window.api.audio.insertPresets`.

## Decisions (Claude decision, safest option)
- Decoy session: factory presets only, the real store is never read or written; a change replies ok (like a normal session) but is not kept — same pattern as plugin hosting settings in decoy.
- Imported presets are stored in the profile store (task manager decision: import allowed, then stored sealed).
- Factory presets can be exported from an unprotected profile (they are app data, not profile data); protected profile refuses all exports.
- Replies use `reason` (task text) rather than the `error` field older audio handlers use.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/insertPresetsIpc.test.ts test/insertPresets.test.ts`: tests 15, pass 15, fail 0. New file test/insertPresetsIpc.test.ts covers: exact channel set; list/save/rename/delete round trip with factory read-only; bad payloads/out-of-range/bad ids refused, nothing written; locked profile (list `locked`, save + import refused); protected profile sealed + export refused before any dialog; damaged store reported `damaged` then kept aside on save; import cancel / newer-version message / too-large message / good file stored; export user + factory, cancel writes nothing; decoy never touches the real store; disabled build refused; preload bridge exposes exactly the six calls on the six channels.
- `npm run typecheck`: clean.
- `npm test`: tests 4578, pass 4573, fail 0, cancelled 0, skipped 5.
- `npm run build`: ok (preload 56.53 kB).
- `npm run docs:map`: Generated docs/MAP.md (2005 inventoried files).
- No in-app check: no UI in this task (3499uh draws the menu).

## Follow-ups
None new; 3499uh (UI-builtin-fx-editors) consumes `window.api.audio.insertPresets`.

## Deviations
None. Dirty planning/ files present on entry (not mine) were left uncommitted.

## Re-promotion 2026-11-18 (claude-opus)
Queue file 3499ugb re-promoted this already-finished task. No code change. Spot check: `node --import ./test/ts-hooks.mjs --test test/insertPresetsIpc.test.ts test/insertPresets.test.ts` → tests 15, pass 15, fail 0; `npm run typecheck` clean. Original work: 6c9035aa7. Result: done.
