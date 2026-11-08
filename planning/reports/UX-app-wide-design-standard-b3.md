# UX-app-wide-design-standard-b3
Agent: Claude
Result: done

## Journey status
No journey changed (screenshots, help page, generator fix; no behaviour change).

## Done
- cp1: new check `planning/app/checks/ux-b3-shell-shots.mjs` (run via `planning/hw.ps1 check`). Mirage + Light, 1280x800 and 3840x2160 (window clamps to the screen height, 3840x1392 on this display): Settings > Appearance, Home, a menu (Edit), a dialog (About), a toast, Command Search (Ctrl+Shift+P). 24 PNGs `planning/app/shots/b3-*.png`, check output `"notes": []` (theme confirmed via `dataset.skin`).
- cp2: copied with `npm run help:shot` to `docs/help/settings/images/` (appearance-mirage, appearance-light, command-search-mirage); new page `docs/help/settings/appearance.md` links them; linked from `docs/help/README.md`. No Appearance help page existed before.
- cp3: full `npm test` and `npm run build` run once.

## Deviations / limits (honest)
- Toast: the real `.toast` element/CSS is inserted by the check (a real notice needs a project with missing files).
- Login/lock: `b3-lock-*-1280x800.png` (MM_ENABLE_LOCK=1, fresh profile) shows Home, not a lock screen: no PIN exists in a fresh profile, so no lock screen appears. Not a real lock-screen capture; the lock banner is covered by b2 cp1 only by token change. Follow-up if wanted: a check that sets a PIN first.
- Existing "privacy harness check": no such check exists in planning/app/checks or package.json; not run.
- Found and fixed: `test/designTokens.test.ts` failed ("committed tokens.css equals the generated tokens") because A3/A4 hand-added elevation, counter and high-contrast tokens to tokens.css but not to the generator. `src/shared/designTokens.ts` now emits them; `npm run ui:tokens` reproduces the committed tokens.css exactly (no diff).

## Tests (real output)
- Before fix: `# tests 2668 / # pass 2666 / # fail 1 / # skipped 1` (designTokens).
- After fix: `# tests 2668 / # pass 2667 / # fail 0 / # cancelled 0 / # skipped 1`.
- `npm run typecheck`: clean. `npm run build`: built OK (renderer, main, preload).
