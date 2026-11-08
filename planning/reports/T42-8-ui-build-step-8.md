Task: T42-8-ui-build-step-8 (plan task 8 = H3a) · Result: done

Changes:
- `src/renderer/src/components/Popup.tsx` (new): portal popup at `document.body`, placed with `placePopover`/`placeFlyout`, re-placed on resize/zoom, flyout submenus, checked/radio/disabled/shortcut rows, `menuitem*` roles, keyboard via `menuNav`, closes on outside click, Escape, Tab, window blur.
- `Menu.tsx`: now a button plus `Popup` (props unchanged); `MenuItem` gained `checked`, `radio`.
- `ContextMenu.tsx`: `ContextMenu` renders through `Popup`; `TitlePrompt` unchanged.
- `src/shared/menuNav.ts` (new): pure next/prev/Home/End/type-ahead/submenu key rules (incl. menu-bar sibling rule for H3b).
- `src/shared/popover.ts`: `placePopover` optional `align: 'right'`; new `placeFlyout`.
- `styles.css`: first-row disabled-heading rule re-targeted, `.menu-check`.
- Tests: new `test/menuNav.test.ts` (7), `test/popover.test.ts` extended (10 total).
- Docs: HANDOFF (Completed + Verification log), CHECKLIST, `ui-plan-build-notes.md` (H3a).

Commits: d95ce9f UI: plan task 8: Popup portal menus with flyouts, placeFlyout, menuNav, ContextMenu migration

Checks: `npm run typecheck` clean. `menuNav` + `popover` + `menuItems` + `shortcuts` tests 26/26. `npm run build` ok. Full `npm test` not run (not a stage end).

Deviations / open questions:
- Items with `items` are now flyouts in both Menu and ContextMenu (were inline groups), as the plan says.
- Hover focuses a row only on a real pointer move (found in-app: a scrolling menu under a resting pointer stole keyboard focus).
- `Popup.onSibling` (Left/Right between top-level menus) is in `menuNav` but is wired by H3b.

In-app checks (`planning/app/checks/t42-8-run.mjs`, 8/8 pass after two fixes found by it: separator/row index misalignment, hover focus theft):
- Project menu is a body portal directly under its button, first row focused: pass.
- ArrowDown / End / Home: pass. Escape closes and refocuses the button: pass. Outside click closes: pass.
- Open recent flyout beside its row (only a disabled "No recent projects" row, so focus stays on the parent): pass; screenshot `planning/app/shots/t42-8-flyout.png` (seen by eye), also `t42-8-project-menu.png`.
- Not exercised in-app: flip near the bottom, 150/200 % zoom, right-aligned Settings menu (button not in the header at that width), a real context menu. Covered only by the pure placement tests; left for H10.

Manual checks needed: right-click menus in Timeline/Library/Browser (now through Popup) and a flyout with enabled rows; menus in a small window and at 150/200 % zoom.
