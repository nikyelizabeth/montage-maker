# CODEX-REPORT: 3499uhcb-FIX-legacy-popup-ui-scale
Agent: claude-opus
Result: done

Journey status: no stage changed; menu-row menus, flyouts and legacy right-click menus now open at their anchor at 125/150 % UI scale. No passing journey stage regressed.

- cp1: measured with planning/app/checks/legacy-popup-zoom.mjs: before the fix every legacy panel sat at zoom x its place (150 %, 1366x768: Edit > Mixer flyout x 1501, right-click menu y 777, both outside the window).
- cp2: components/Popup.tsx `placeMenuPanel` converts anchor, panel size and viewport once with toCssBox / rootZoom (MenuPanel + TitlePrompt usePlaced); popover.test.ts flyout + point + 100 %-unchanged test. Harness 1366x768 + 1440x900 at 100/125/150 %: File, Edit, Edit > Mixer, track right-click all inside + near; 100 % coordinates unchanged.
- cp3: 150 % shots read (edit-mixer, ctx); self-review table in planning/reports/3499uhcb-FIX-legacy-popup-ui-scale.md.
- Tests: popover 15/15; full npm test 4698 tests, 4692 pass, 0 fail, 6 skipped; typecheck + build ok; MAP regenerated.
- Follow-ups: none. Full report: planning/reports/3499uhcb-FIX-legacy-popup-ui-scale.md
