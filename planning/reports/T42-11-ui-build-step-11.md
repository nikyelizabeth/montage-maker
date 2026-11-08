Task: T42-11-ui-build-step-11 · Result: done

Task 11 in commit order is H4b (macOS native menu + Linux fallback), matching the P-H-W-S order of plan 15.1 (tasks 8, 9, 10 = H3a, H3b, H4a).

Changes:
- `src/shared/nativeMenu.ts` (new): pure macOS menu built from MENU_MODEL/COMMANDS; accelerators shown with `registerAccelerator:false`; dynamic lists omitted; locked = app + Edit roles, no commands.
- `src/main/appMenu.ts` (new): Electron glue, darwin only; a click sends a command id on `menu:command` to the editor.
- `src/main/index.ts`: `refreshAppMenu()` on ready (darwin) and on every security change. Menu stays null on Windows/Linux.
- `src/preload/index.ts`: `window.onMenuCommand`.
- `src/renderer/src/useShortcuts.ts`: listener runs the command only if the id is in the closed list and the app is unlocked.
- `test/nativeMenu.test.ts` (new, 5 tests, includes the Linux/macOS/Windows chrome rules).
- `docs/HANDOFF.md`: completed entry.

Commits: 91a8d6c UI: plan task 11: macOS native menu from the command model, Linux chrome fallback tested

Checks: typecheck clean. `test/nativeMenu.test.ts` 5/5 pass. Full npm test/build not run (not a stage-end task).

Agent findings: none consulted.

Deviations / open questions:
- Linux: native frame + in-window menu bar is the default and `MM_CHROME=integrated` opts into the overlay. This already existed in `shared/chrome.ts`; I only added tests.
- The plan's "fall back to native frame if window creation options are rejected" is not implemented. Electron does not throw for these options, so there is nothing to catch. Deferred.
- A decoy session keeps the normal menu so it looks ordinary. Only the lock screen gets the minimal menu.
- CHECKLIST not updated (task 11 does not complete a checklist stage). The plan's "Changes during build" section was not edited.

In-app checks: none. The change is inactive on Windows, and the only in-app effect is that the Windows menu stays null.

Manual checks needed: macOS and Linux behaviour is untested because there is no such machine. On a Mac, check that the menu bar shows the model's menus and that a click runs the command once (no double run with the shortcut). Also check that the locked menu shows only the app and Edit menus.
