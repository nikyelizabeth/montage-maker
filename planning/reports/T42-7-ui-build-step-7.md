# Report

Task: T42-7-ui-build-step-7 (plan task 7 = H2c) · Result: done

Changes:
- `src/shared/shortcuts.ts` (new): pure `commandForKey`, `shortcutTable`, `NOT_DISPATCHED` (file.rename stays in TopBar), `POPOUT_SHORTCUTS`.
- `src/renderer/src/useShortcuts.ts` (new): the single global keydown listener; runs the bound command via `runCommand`.
- `src/renderer/src/App.tsx`: removed the three key handlers (undo/redo, Ctrl+L, F1/N/O/S) and the `commands` ref; calls `useShortcuts(isUnlocked)`.
- `test/shortcuts.test.ts` (new, 6 tests): dispatch table, macOS Cmd, text-field rule, locked, pop-out subset, accelerator-conflict test.
- HANDOFF (Completed + Verification log), CHECKLIST, `docs/spec/2026-11-03-ui-plan-build-notes.md` (H2c).

Commits: fce0a2b UI: plan task 7: useShortcuts replaces App key handlers; shortcut dispatch + conflict tests

Checks: `npm run typecheck` clean; `test/shortcuts.test.ts` 6/6; `test/menuItems.test.ts` + `test/accelerator.test.ts` 9/9. Full `npm test` / `npm run build` not run (not a stage-end task).

Agent findings: none consulted.

Deviations / open questions:
- Pop-out subset (undo, redo, lock) is defined and tested, but not wired into pop-out windows: they have no key handling and forwarding needs new validated `cmd` intents in `shared/uiSync.ts`. Noted in the build notes; suggested for H4a.
- Small tightening: undo/redo no longer fire while the workspace is locked or gated (before, they ignored that state).

In-app checks: none run (dispatch covered by the unit table; not a UI-layout change).

Manual checks needed: in the app, try Ctrl+Z / Ctrl+Y, Ctrl+S, Ctrl+Shift+S, Ctrl+N, Ctrl+O, Ctrl+L and F1; confirm Ctrl+Z inside a text field still undoes the text and not the project.
