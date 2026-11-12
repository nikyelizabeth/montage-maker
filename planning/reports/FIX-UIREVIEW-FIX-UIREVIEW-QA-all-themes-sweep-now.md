# FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now — report

Agent: claude-opus
Result: done

## Journey status
No journey stage changed. Visual-only token change for High contrast on the Light skin; all other themes unchanged (qa:ui 0 fails outside hc-light rows).

## What / why
Fixes the token-level findings of planning/reports/UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md:
1. **MEDIUM — High contrast did nothing on Light.** Added `:root[data-contrast='high'][data-theme='light']` (ui/tokens.css, generated from src/shared/designTokens.ts) mirroring the dark block: `--bg #ffffff`, `--panel #ffffff`, `--panel-2 #eef0f4`, `--border #4a505e`, `--text #000000`, `--muted #2f3440`, `--counter-glow none`. Same values as the new `HIGH_CONTRAST_LIGHT_SURFACES` in src/shared/appearance.ts. Selector specificity (0,3,0) beats `:root[data-theme='light']` (0,2,0) in styles.css. The renderer already sets `data-contrast='high'` for every theme (src/renderer/src/appearance.ts l.30), so no logic change.
2. **LOW — Light meter lit vs idle.** `--meter-off` stays 0.5 (manager decision). New unit test: lit segment colour vs its idle (50%) colour on bg/panel/panel-2, Light and hc-light: 1.70–2.55:1, all ≥ 1.5:1.

Touched modules: shared design tokens (designTokens.ts → ui/tokens.css), shared appearance values (appearance.ts), tests. No component, IPC or project-format change.

## Commits
- efbbdbfe cp1+2: tokens + appearance values + tests
- (this commit) cp3+4: hc-light baselines, report, follow-up, log

## Tests (verbatim counts)
- `node --import ./test/ts-hooks.mjs --test test/themeContrast.test.ts test/appearance.test.ts test/designTokens.test.ts` → `tests 37, pass 37, fail 0`. New/extended: hc-light variant runs through every theme×accent contrast check (now 8 variants); "high contrast on Light: tokens.css block equals HIGH_CONTRAST_LIGHT_SURFACES (text 7:1, muted 4.5:1, border 3:1 on every surface)"; "Light meter: a lit segment differs clearly from an idle one on every transport surface (1.5:1)" → `light lit-vs-idle ratios: light #009e73 on bg: 1.78; … #9a5b00 on panel: 2.55; … high-contrast-light #9b7bff on panel-2: 1.72`.
- `npm run typecheck` → clean.
- `npm run build` → ok.
- `npm run qa:ui -- --matrix=nightly --only=1366x768@100` (before baseline update) → `qa:ui: FAIL (pass 514, fail 18, untested 5, blocking 14)`: the 14 high fails are exactly the 14 `*-hc-light-1366x768@100` rows (the intended change, 3.5–92% differ); the 4 medium fails are the known run-state rows (music-mirage/gray/hc 0.38–0.46% at x11-243, jobs-studio 0.24%) seen in earlier runs, not this change.
- `--update-baselines` run → `qa:ui: PASS (pass 532, fail 0, untested 5, blocking 0)`. Committed only the 14 hc-light rows; every other rewritten row restored with `node planning/app/restore-baselines.mjs` (30 restored).

## Shots read (planning/app/shots/qa-ui/, 1366x768@100)
video-hc-light (vs its old baseline = Light look), music-hc-light vs music-light, home-hc-light vs home-light, settings-hc-light.

| element | before (hc-light = Light) | after | fixed |
|---|---|---|---|
| Page background | #f4f5f8 grey-white, pink glow | pure white | yes |
| Body / heading text | #1b1e26 | black | yes |
| Muted text (hints, captions, "Sort", status) | #535b6a mid grey | #2f3440 dark slate | yes |
| Button / chip / input borders (Video toolbar, Sort chips, Home cards, Music transport keys, LCD, Video/Music/Music Video tabs) | #cfd3dc pale, barely visible | #4a505e dark outline (8.0:1) | yes |
| Home cards (Create, Recent, Jobs/Templates/What's new/Library) | pale edges | dark outlined cards | yes |
| Settings dialog theme preview tiles, selects | pale borders | dark outlines | yes |
| Counter glow | n/a on Light | none | yes |
| Light meter idle vs lit | idle 0.5 | unchanged (test proves ≥1.5:1 lit vs idle) | kept |

Light (non-hc) rows did not change (no light-* fail in the run).

## Follow-ups
- planning/queue/3462h1cb-FIX-hc-label-light.md: Settings label still reads "High contrast (dark themes)" (AccessibilitySettings.tsx l.64, docs/help/settings/{appearance,accessibility}.md); now wrong since it works on Light. Outside this task's Owns.
- Review 3462h1d is queued by 3462h1c1 (per task text).

## Deviations
- `git checkout`/`git restore` were refused; the baseline restore script reset my 14 staged rows' working copies to the old HEAD, so I committed from the index and re-ran restore-baselines.mjs after the commit to bring the working copies to the new HEAD.
