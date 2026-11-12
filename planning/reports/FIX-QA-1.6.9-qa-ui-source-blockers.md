# FIX-QA-1.6.9-qa-ui-source-blockers

Agent: Claude
Result: done

## What / why
- CP1 axe `label-content-name-mismatch` on `.home-avatar`: the aria-label now starts with the visible name (`Tester, account menu`; locked: `Tester, profile locked — open login`) and the avatar initial is drawn by CSS (`data-initial` + `::before`), so the button's visible text is only the name. (Renaming the label alone was not enough: the initial letter counted as visible text.) Module: `AccountMenu.tsx`, `styles.css`.
- CP2 Home top bar at 1366@100: `@media (max-width: 1400px)` lets the search field shrink to 56 px and hides its `Ctrl K` hint (it still opens Command Search); gap 8 px. No feature removed. New shot read: `planning/app/shots/qa-ui/home-mirage-1366x768@100.png` shows full "Tester" chip, no horizontal scrollbar; old baseline showed clipped "Tester" + scrollbar.
- CP3 design-tokens: HubView type icons now take their stroke from `--muted` (runtime, `typeIconPic`), dim overlay uses `color-mix(... black ...)`, styles.css `#000` -> `black`, three raw font sizes -> `--font-sm`, `--font-md`, `calc(var(--font-xs) * 9 / 11)` (same rendered size). `npm run design:check`: OK, 0 excess.
- CP4 Player rows: palette label did not match; Player is now a page with a Home-nav tab, harness uses `nav('^Player')`. Rows are now tested (were UNTESTED). Harness uiScale-150 layout step also looked for an "Accessibility" tab; Accessibility now lives under Appearance, regex fixed (`planning/app/checks/qa-ui-harness.mjs`).

## Baselines (deliberate, cause stated)
- Committed `94221060`: the 12 rows (home|dialog-command-search|settings|profile x mirage|light|hc @1366x768@100), Home-header fix.
- Committed `0065743a`: the same four pages at 1366@150 and 1920@100/@150 plus all Player rows. Cause: HEAD baselines predated the deliberate header bell/Help/avatar change, the storage "Clean-up never deletes..." hint being hidden, and Player becoming a page. The task text assumed 1920/@150 still passed; they did not (region x24-1895 y467-980 = Home body/storage, not the header). Read one new 1920 baseline (home-mirage-1920x1080@100) and all 1366@100 ones listed above.
- music-*/video-* rewrites from the update runs were NOT committed (restored to HEAD).

## Tests (real output)
- `npm run typecheck`: clean. `npm run build`: ok.
- `npm test`: tests 3863, pass 3860, fail 0, cancelled 0.
- `npm run qa:ui` (pr matrix, no update): `PASS (pass 723, fail 2, untested 5, blocking 0)`.
  Remaining: `music-mirage-1366x768@100 0.38%` and `music-light-1366x768@100 0.44%` (medium, region x11-243 y88-742, music left panel; pre-existing, not part of this task, not blocking). Untested: login/live/capture/image/documents (not present in build).

## Follow-ups / observations
- Music left-panel visual diff at 1366@100 (2 medium): unexplained, needs a look by whoever owns Music Studio; not refreshed.
- Status bar hint "Notification centre (bell) and Help (?) open as side panels..." is still a permanent line (manager already noted).
- `planning/app/checks/ux-*.mjs` working-tree edits were pre-existing and left alone.
