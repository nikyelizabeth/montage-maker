Task: T42-5-ui-build-step-5 (plan task 5 = H2a, command registry core) · Result: done

Changes:
- `src/shared/commands.ts` (new): static `COMMANDS` (51 ids: App-level handlers that exist today, plus `local: true` component keys), `commandState` (closed `NeedKey` list, capability permission), `validateCommands`, `isCommandId`.
- `src/shared/menuModel.ts` (new): `MENU_MODEL` (File, Edit, View, AI, Tools, Security, Window, Help), `menuCommandIds`, `unresolvedMenuIds`.
- `src/renderer/src/store/commands.ts` (new): bindings (`registerCommand(s)`, `runCommand`); refuses unknown ids. Nothing bound yet (H2b).
- `docs/spec/2026-11-03-ui-command-map.md` (new): menu item -> id -> existing handler, plus an "omitted: reason" table.
- `test/commands.test.ts` (new): 13 tests.
- `docs/spec/2026-11-03-ui-plan-build-notes.md`, `docs/HANDOFF.md`, `docs/CHECKLIST.md`: updated.

Commits: df393b1 UI: plan task 5: command registry core, menu model, command map

Checks: `npm run typecheck` clean. `test/commands.test.ts` 13/13 pass. Full `npm test` and `npm run build` not run (not a stage-end task; no UI change).

Agent findings: none consulted.

Deviations / open questions:
- Menu model is smaller than plan section 4. Only commands whose handler exists at App level are in it. Trim, Timeline, Clip, Playback and Media menus are empty, so they are not in the model. Their items are listed as omitted in the command map and arrive with H6/H7. Recorded in the build notes.
- Cut/Copy/Paste omitted: no clip clipboard exists.
- Quick/Advanced, fullscreen, region show/hide and presets are not registered (no App-level handler or feature yet).

In-app checks: none (no UI change).

Manual checks needed: none.
