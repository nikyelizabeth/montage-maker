# UX-app-wide-design-standard (slice A1)

Agent: Claude
Result: partial (A1 done; rest split into 3464b, 3464c, 3464d)

## What
Theme engine: `ThemeMode` = system, mirage, studio, hardware, light, gray, pink. Mirage is the default; stored legacy `dark` migrates to `mirage`; unknown values fall back to Mirage. `system` resolves to Mirage (dark) or Light. `data-theme` stays light|dark (base), new `data-skin` carries the concrete theme; styles.css has a token block per new theme. Main process: per-theme window background/title-bar colours (`windowColors` accepts a theme or base) and `nativeThemeSource`. Settings > Appearance dropdown lists all themes automatically. Gallery pages updated.

## Commit
bb1a7cb8 (Claude)

## Tests
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/appearance.test.ts test/theme.test.ts`: appearance 13/13 pass, theme 3/3 pass. New test: every theme defines every surface token, CSS equals the shared table, text >= 7:1 and muted/danger/warn/ok >= 4.5:1 on all surfaces. It caught Gray danger failing AA on the raised panel; fixed (#ffa3ac).
- Full `npm test`, build and harness screenshots NOT run in this session (per minimal-checks rule: before the last commit of the task).

## Not done / follow-ups
- 3464b: live previews in Settings, High-contrast Mirage, reduced-motion/counter font, pink default accent, extra tokens, slice B shell.
- 3464c: slice C media surfaces. 3464d: slice D + design-standard check.
- Screenshots of Settings in all themes: pending in 3464b.

## Deviations
Studio/Hardware/Gray/Pink palettes are my own choices (no hex values exist in the decision docs); they are easy to retune in `SKIN_SURFACES` + styles.css (test keeps them in sync).
