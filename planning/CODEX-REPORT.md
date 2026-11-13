# CODEX-REPORT: 3499uhc-FIX-popover-ui-scale-menu-focus-fx-menu
Agent: claude-opus
Result: done

Journey status: Music Studio J1 mixing: effect-editor menus work at 125/150 % UI scale and by keyboard; Edit › Mixer has the effect commands; own presets can be renamed/exported/deleted. No passing journey stage regressed.

- cp1: one window-px -> CSS-px conversion (shared/popover.ts zoomOf/toCssBox; usePopoverPlace; ui ContextMenu via cssPoint); InsertEditor's local correction removed. 150 % compressor menu now at 444,699 under its control (was 656,1039, outside 1440x900).
- cp2: MenuList focuses its start item once the popover is visible; ContextMenu returns focus to its opener; Escape closes only the menu.
- cp3: Edit › Mixer (5 effect commands), snapshot menu paths, ui:inventory.
- cp4: Rename / Export / Delete (confirmed) own presets through the existing insertPresets bridge.
- cp5: harness fx-editors-cp3.mjs at 1366x768 + 1440x900, 100/125/150 %: every menu inside + near, focus menuitem, focus back, dialog stays open; shots read; help effects.md updated.
- Tests: full npm test 4697 tests, 4691 pass, 0 fail, 6 skipped; typecheck + build ok; MAP regenerated.
- Follow-up: queue/3499uhcb-FIX-legacy-popup-ui-scale.md (components/Popup.tsx menu-bar menus likely have the same zoom offset; outside Owns).
Details: planning/reports/3499uhc-FIX-popover-ui-scale-menu-focus-fx-menu.md
Manager: delete planning/tmp-snap.txt (stray scratch). Untracked test/j2kProbe.scratch.test.ts and entry-dirty planning files are not mine.
