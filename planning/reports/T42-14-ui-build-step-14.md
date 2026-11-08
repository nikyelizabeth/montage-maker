Task: T42-14-ui-build-step-14 (plan task 14 = H7, menus part 2) · Result: done

Changes:
- `src/shared/commands.ts`: `Media` category; `media.importFiles`, `media.importFolder`, `security.signOut`, `help.shortcuts`; pure `shortcutGroups(platform)`.
- `src/shared/menuModel.ts`: new Media menu; Sign out in Security; Keyboard shortcuts in Help.
- `src/renderer/src/App.tsx`, `store/menuItems.ts`: handlers (`importPaths` with the pickers, same `guard` sign-out path as the Profile dialog, shortcuts dialog state).
- `src/renderer/src/components/ShortcutsDialog.tsx` (new): read-only list generated from the registry.
- `test/commands.test.ts`: 2 new tests. Docs: command map, build notes, HANDOFF (Completed + Verification log), CHECKLIST.
- AI, Tools, Window and the other Security/Help rows were already bound in H2b and are unchanged.

Commits: 29505ca UI: plan task 14: menus part 2 (Media, Sign out, Keyboard shortcuts)

Checks: `npm run typecheck` clean (re-run after the last style tweak). `test/commands.test.ts` 16/16. `npm run build` ok. Full `npm test` not run (not a stage end).

Agent findings: none consulted.

Deviations / open questions:
- Only rows with an App-level handler were added. Media search/sort/relink, AI chats/models, Tools batch, Help guides and the other Security pages live inside components or have no destination. They are listed as omitted in the command map.
- `planning/app/checks/t42-14-run.mjs` is gitignored, so it is not in the commit.

In-app checks (`planning/app/checks/t42-14-run.mjs`, 10/10 pass):
- The bar lists the six new menus.
- Each menu opens with its expected rows.
- Help > Keyboard shortcuts opens the list (Ctrl+S etc.) and Escape closes it.
- Screenshots: `planning/app/shots/t42-14-menu-{media,ai,tools,security,window,help}.png`, `t42-14-shortcuts.png`. I looked at `t42-14-shortcuts.png` by eye. The other menu shots were not looked at. The shortcuts shot predates a final table-width style tweak, which is typechecked only.

Manual checks needed:
- Run Import files and Import folder from the Media menu (native pickers).
- Run Sign out from the Security menu.
- Confirm the shortcuts dialog columns line up after the width tweak.
- macOS native menu with the new rows (untested).
