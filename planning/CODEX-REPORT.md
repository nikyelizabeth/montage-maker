# ARCH-navigation-store
Agent: claude-opus
Result: done

Journey status: no regression. Every page → every studio, studio → every page and the menu row on every screen pass in-app. No visible change: the A/B against the pre-refactor build gives an identical set of 140 failing qa:ui rows (pre-existing drift) and 166/169 shots pixel-identical; the 3 that differ are dynamic regions (audio state, estimate, text).

- New `src/renderer/src/navigation/`: a pure `navReduce` (openPage, openStudio, enterEditor, launch, back), `studioSwitch` (feature-flag aware), selectors, the `useNavigation` hook, and a README contract. App.tsx has no setView/setStudioAsk left; a test enforces this.
- Tests:
  - navigation tests: 27/27;
  - full `npm test`: 3009 tests, 3008 pass, 0 fail, 1 skipped;
  - typecheck and build: ok;
  - in-app: fix-library-nav-inapp ALL PASS (27), ux-menu-row-everywhere ALL PASS (32). Both checks were updated for earlier UI renames.
- qa:ui pr: 730 checks, 585 pass, 140 fail, 5 untested. The pre-refactor build gives the same numbers and the same failing rows. No baselines were refreshed.
- Details and the transition table: planning/reports/ARCH-navigation-store.md.
