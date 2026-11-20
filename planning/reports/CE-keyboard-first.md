# CE-keyboard-first (1.6.17, lane A)

Agent: Claude
Result: done

## What / why
Every editing action of the release is now a registry command, so Ctrl K, menus and key rebinding all reach it. The gaps found: the source monitor's I / O / X keys were hard-coded in `SourceMonitor.tsx` (not rebindable, not in Ctrl K), and "create subclip" existed only in a mouse context menu.

Touched modules: `src/shared/commands.ts` (4 new local commands), `src/renderer/src/components/SourceMonitor.tsx` (handlers registered with `registerCommands`; keys now resolve through `localCommandForKey`; Alt+I / Alt+O stay as fixed clear keys), `src/shared/automation/commandMeta.ts` (new `source.*` ids held back from automation until reviewed, the safe default), `docs/spec/2026-11-03-ui-command-map.md`, fixtures `test/fixtures/shortcut-snapshot.json` (4 rows added by hand: agents cannot delete the file to regenerate it) and `test/fixtures/ui-feature-inventory.json` (`npm run ui:inventory`), help page, generated offline help, `docs/MAP.md`.

## Checkpoints
1. **Table + conflicts** (commit c91b2df1b, then this one): `test/keyboardFirst.test.ts` maps 35 release actions to registry ids and lists every local key shared by two commands with the focus owner that decides (`,` `.` `J` `K` `L` `I` `O` `X` `M` `V` `C` `N` `Shift+L` ...). No unresolved conflict. G4: additive defaults, no KEYMAP_VERSION bump; user overlays that never listed the new ids pick them up unless the chord is already theirs.
2. **Keyboard-only walk**: `planning/app/checks/CE-keyboard-first.mjs` (tag regression). Setup is harness-provided (project open, Advanced mode, library card selected, clips with audio); the walk is key events only. Real output (final run):
```
PASS Ctrl K opens the source monitor
PASS I and O mark a source range {"marks":{"in":0.1,"out":0.5}}
PASS Ctrl K creates a subclip from the marks {"subclips":1}
PASS comma inserts the marked range (3 clips)
PASS Ctrl+Z undoes the insert (one step)
PASS Shift+T, N, period: one-frame roll trim {"before":3,"after":3.033}
PASS L then K: dynamic trim kept {"before":3.033,"after":3.867}
PASS Shift+J changes the clip (J cut)
PASS V disables the selected clip
PASS Ctrl K reaches Export {"dlg":true}
```
   Honest limits: key events are synthetic (dispatched to the focused element / window), as in the other checks; the walk stops at Export dialog open (it does not run an export; export itself has its own checks). The first run failed on a stale build (needed `npm run build`), then on the read-only Quick-mode timeline and a fixture without audio: all setup, fixed in the check.
3. **Help**: `docs/help/video/keyboard-editing.md` (+ README index, offline pages regenerated, coverage regenerated), screenshot `docs/help/video/images/ce-keyboard-first-mirage.png` (source monitor after a keyboard subclip, 1366x768 Mirage; shot from `planning/app/shots/ce-keyboard-first-source-1366x768.png`). The printable sheet is the existing Help > Keyboard shortcuts list generated from the registry.

## Tests (real output)
- `npm run typecheck`: clean.
- Targeted: `keyboardFirst`, `commands`, `shortcuts`, `keymap`, `shortcutSnapshot`, `uiReachability`, `automation`, `checkRegistry`: all pass (e.g. 58/58 in the last targeted run).
- Full suite (dot reporter, last run): one failure, `timecodeSyncSettings.test.ts` "loopback self-test" (`false !== true`). It passed in the two earlier full runs and passes alone (10/10): timing flake under load, unrelated to this change; not recorded in docs/FLAKY.md (lane-shared file), flagged here.
- `npm run build`: ok. `npm run docs:map:check` was stale before `npm run docs:map`; regenerated.

## Deviations / decisions
- Codex decision: `source.makeSubclip` has no default key (Ctrl K + media menu only) to avoid a new collision.
- Codex decision: `source.*` held from automation (`HELD_ID`), reviewer to open later.
- Not done: focus-order / visible-focus audit beyond the existing focus-ring tests; no new focus changes were needed in this scope.

## Follow-ups
Re-run `npm test` once more on a quiet machine to confirm the timecode flake.
