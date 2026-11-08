Task: UI1-themes-accents · Result: done

Changes:
- `src/shared/appearance.ts` (new): theme modes, 7 accents, light/dark surface tables, contrast maths, `checkCustomAccent`, `cleanAppearance`, `effectiveAppearance` (locked/unreadable gives the neutral default).
- `src/renderer/src/styles.css`: token blocks (light theme, accent per theme, `--accent-fg/--warn/--ok/--hover…`), forced-colors and `:focus-visible` rules, Appearance swatch styles. All stray hex/rgb literals converted to tokens, except black/white (media surfaces, scrims) and `color-mix` of `--accent`.
- `src/renderer/src/appearance.ts` (new): applies `data-theme`/`data-accent`, follows Windows via `matchMedia`, custom accent vars. `main.tsx`: starts it before first paint, pop-outs and monitors follow the editor. `App.tsx`: `useAppearance(settings.ui.appearance, unlocked && !!settings)`.
- `components/AppearanceSettings.tsx` (new), `PreferencesDialog.tsx`: Preferences > Appearance (Theme, 7 swatches, contrast-checked custom colour).
- `TimelineView.tsx`: canvas accent tints via `withAlpha(col.accent)`, redraws on theme change. `CommandSearch.tsx`: accent token.
- Main: `appearance.ts` and `appearanceState.ts` (new) set `nativeTheme.themeSource`, recolour all window backgrounds and the title-bar overlay live (also on `nativeTheme` "updated"), broadcast `appearance:changed`. `index.ts`, `ipcGuard.ts`, `monitorWindows.ts`, `workspaceWindows.ts`, `windows.ts` (delivery and a view-readable `appearance:get`), `preload`, `chrome.ts` (theme-aware overlay), `settings.ts` and `types.ts` (`ui.appearance`, per profile). A lock or decoy resets the native look to the default. `pickerPage.ts`: profile chooser follows the system theme with the neutral purple.
- `test/appearance.test.ts` (new, 12 tests). Planning helpers: `planning/app/checks/ui1-themes.mjs`, `ui1-css-tokens.mjs`.

Commits: 32ca171 UI 1.6.2: UI1-themes-accents Themes, accents and design tokens

Checks: `npm run typecheck` clean. `npm test`: 1538 tests, 1537 pass, 0 fail. `npm run build` ok.

Agent findings: none consulted.

Deviations / open questions:
- Setting is stored in `ui.appearance` of the profile settings. Before unlock (and in decoy) the app uses Follow system + purple.
- The token coverage test allows only `#000/#fff` and `rgba(0,0,0|255,…)` literals; preview overlays (layout boxes, draw bands, safe area) deliberately stay literal because they sit over the Preview.
- White on the default purple (#7c5cff) is 4.3:1, so the accent-fill/label check uses 3:1 (bold button labels). The default colour is unchanged.
- The progress-bar gradient end changed from #b04bff to `--accent-2`.
- `window.resizeTo` did not change the test window (fullscreen, 5120x1440), so the 1280x720/1920x1080 shots are at the real window size. No layout changed in this task. No DPR 1.5 shots.
- No in-app test of an actual Windows theme flip or of locking while Light is selected; both are covered by unit and source tests only.

In-app checks (all PASS, via `ui1-themes.mjs`):
- Default Follow system + purple.
- Theme/accent switch live for dark/light/system × purple/orange; the choice is persisted in settings.
- Too-dark custom colour refused with a message; a visible one applied.
- Detached Library window follows the light theme and the custom accent.
- Screens: `planning/app/shots/162-UI1-{dark,light,system}-{purple,orange}-{1280,1920}.png`, `162-UI1-prefs-*.png`, `162-UI1-detached-light.png`.

Manual checks needed:
- Flip Windows light/dark while the app is open with Follow system, and look at the title bar buttons and menus.
- Read through the Library, Browser, Jobs and dialogs in Light for any leftover low-contrast spots.
- Try Windows High Contrast mode.
