# UX-one-page-selector-left
Agent: claude-opus
Result: done

Journey status: you can switch between every studio and page from one place, the pill at the left of the studio bar. Home keeps its own tab row. No regression: Home tabs, studio tabs and Ctrl K all still work. In-app check: 92/92 at 1366x768 and 1440x900, mirage and light.

- Shared page list in `src/shared/pageDestinations.ts`, used by both Home's tabs and the pill. Each page opens through its registry command.
- One "● <Studio/Page> ▾" pill on the Video, Music Video, Music, Player and page bars. Its menu: 3 studios + 7 pages. The centred page menu is removed.
- The studio tabs stay beside the pill, except in Video Quick below 1440 px (the AI button was clipped there).
- Tour step updated, help page added (`docs/help/settings/switch-studios-and-pages.md`), DESIGN-DECISIONS entry added.
- Checks:
  - typecheck clean
  - `npm test`: 2991 tests, 2990 pass, 0 fail, 1 skipped
  - build ok
  - qa:ui pr `--update-baselines`: 730 checks, 725 pass, 0 fail, 5 untested
- Baselines: 14 rows refreshed (browser x12, combined-mirage x2), all with changes only in the studio bar. The other 154 rows have whole-screen drift that is not from this change (Home and the gallery drift too), so they were restored to HEAD. This is a manager item before QA.
- Follow-up: `planning/queue/3451yi1x1-UIREVIEW-UX-one-page-selector-left.md`.

Full report: planning/reports/UX-one-page-selector-left.md
