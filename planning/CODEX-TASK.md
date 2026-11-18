## STATE (updated 2026-11-18 by claude-opus)
Last commit: 6c9035aa7 FEATURE-builtin-fx-presets-ipc: insertPresets list/save/rename/delete/import/export IPC + typed preload bridge (Claude)
Done: 1, 2, 3 (all in 6c9035aa7 on 2026-11-13; this promotion is a duplicate — re-verified 2026-11-18: insertPresetsIpc+insertPresets 15/15, typecheck clean)
Next action: none — task closed; runner promotes the next queue file.
Failing: none
Files in progress (uncommitted): none (runner's queue-file deletions and untracked Testing/, PluginHost.cpp.tail.txt, vendor/ffmpeg-public-safe/ were dirty on entry and are not mine)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FEATURE-builtin-fx-presets-ipc
Release: 1.6.11
Lane: A
Size: small
Depends: FEATURE-builtin-fx-automation-presets
Owns: src/main/audioIpc.ts (insert preset handlers only), src/main/insertPresets.ts, src/preload/ (insert preset bridge only), src/shared/audioInserts.ts (preset helpers only), test/
Must-not-touch: plugin presets (src/main/pluginPresets.ts behaviour), renderer UI (the preset menu is built by 3499uh), native/
Tests: typecheck; test/insertPresets.test.ts + a new IPC handler test; full npm test + build before the last commit

## Goal
The renderer can list, save, rename, delete, import and export the user's built-in effect presets through IPC, so 3499uh (UI-builtin-fx-editors) only has to draw the menu.

## Checkpoints
1. Main handlers (audioIpc.ts or a small sibling module registered from it): `insertPresets:list` (factory presets read-only + the active profile's user store via `loadInsertPresets(profileDir, crypto)`), `insertPresets:save|rename|delete` (shared `addUserPreset/renameUserPreset/deleteUserPreset`, then `saveInsertPresets`), `insertPresets:import` (open dialog, `.json`, `importInsertPresetFile`), `insertPresets:export` (save dialog, `exportInsertPresetFile`, refused with its message on a protected profile). Use the same profile folder + `CacheCrypto` the plugin presets use (pluginPresets.ts callers). Every payload validated (ids, names, insert body via insertProblem); results are `{ ok, reason }`, never throws to the renderer. Done when: handler tests cover list/save/rename/delete round trip, locked profile refused, damaged store reported as `damaged`, import of a bad file returns the message.
2. Preload bridge (typed, only these calls). Done when: typecheck passes and a test asserts the bridge exposes exactly these methods.
3. Report planning/reports/FEATURE-builtin-fx-presets-ipc.md, Status: done.

## Manager decisions (from FEATURE-builtin-fx-automation-presets, claude-opus 2026-11-13)
- Store file: `insertpresets.json` / sealed `insertpresets.enc` in the profile folder (same pattern and aside-on-damage rule as pluginpresets).
- Factory presets stay in code (FACTORY_PRESETS), never in the user store; `factory.*` ids are refused for user presets.
- Export from a protected profile is refused (preset data never leaves the encrypted profile store as plaintext); import is allowed (the imported preset is then stored sealed).
- Preset files: version 1 when a 1.6.10 build can read it, 2 otherwise; a newer version / unknown type / extra params is refused with "made with a newer version"; out-of-range values refused, never clamped; files over 64 KB refused before reading.
