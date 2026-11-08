Task: T42-9-ui-build-step-9 (plan task 9 = H3b) · Result: done (component built, not mounted)

Changes:
- `src/renderer/src/components/MenuBar.tsx` (new): menubar/menuitem roles, roving tabindex, Alt tap / F10 focus the bar, Alt+letter opens a menu, Left/Right/Home/End, Down/Enter/Space open, Escape leaves, hover-switch while a menu is open, Left/Right inside a menu via `Popup.onSibling`, underlined mnemonic.
- `src/shared/menuNav.ts`: `assignMnemonics`, `mnemonicIndex`, `stripMnemonicMarker`, `stepBar`.
- `src/renderer/src/styles.css`: `.menubar*`.
- `test/menuNav.test.ts`: 3 new tests.
- HANDOFF (Completed + Verification log), CHECKLIST, `docs/spec/2026-11-03-ui-plan-build-notes.md` (H3b section).

Commits: 9718737 UI: plan task 9: MenuBar keyboard, Alt access, mnemonics, aria roles

Checks: `npm run typecheck` clean; `test/menuNav.test.ts` 10/10 pass. Full `npm test` and build not run (not a stage end).

Agent findings: none consulted.

Deviations / open questions:
- MenuBar is NOT mounted: the old TopBar dropdowns remain until H5/H6 (plan says no layout change yet), so mounting would duplicate menus. H5/H6 must pass it `MENU_MODEL` menus resolved with `resolveMenu`. Noted in build notes.
- Alt-tap behaviour also depends on H4a removing the native Electron menu (Alt would otherwise show it).

In-app checks: none (component not reachable in the app).

Manual checks needed: once mounted (H5/H6): Alt/F10 focus, Alt+letter, Left/Right switching, hover-switch, Escape focus return, underline of mnemonics while the bar has focus.
