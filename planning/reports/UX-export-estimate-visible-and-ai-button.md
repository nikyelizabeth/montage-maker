# UX-export-estimate-visible-and-ai-button
Agent: Claude
Result: partial (code, tests, baselines done; mirage/light/hc 1440x900 shots of Video advanced, Combined, Music, Home not taken)

## What
- `Header.tsx`: the live `ToolbarEstimate` chip now sits in the Advanced/Combined studio bar right before the page tabs/Export (`estimateChip`, `short={!wide}` so it collapses to "~time" under 1100 px, never disappears). "Export estimate…" stays in the More menu.
- `Header.tsx`: new `aiButton` (shared `Button`, text "AI", `aria-label="AI Assistant"`, `aria-pressed`, title "Assistant (AI)", `data-testid="assistant-btn"`) shown only when `assistantShown`; used in the video studio bar, Music bar and the standard/Home header (replaces the "Assistant" text button). The More menu no longer carries "Assistant".
- `styles.css`: `.ai-btn` / `.ai-btn-text` use `--brand-a → --brand-b` (the `.brand-wordmark-mirage` gradient; `.ai-btn` added to the brand token scope); `.studio-estimate .estimate-btn` gets the bar control border/radius.
- `LoginTiles.tsx`: removed a pre-existing raw hex fallback (`var(--muted)`), which was the only remaining qa:ui lint fail.
- aria-label is "AI Assistant" rather than "Assistant": axe `label-content-name-mismatch` (serious) requires the visible text "AI" in the name.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/studioBarAi.test.ts`: 3 pass, 0 fail (source-level checks; no component harness cheap here).
- `npm run typecheck`: clean. `npm test` (before the aria-label rename): tests 2944, pass 2943, fail 0. `npm run build`: ok.
- `npm run qa:ui -- --matrix=pr --only=1366x768@100`: first run 20 fails (axe label mismatch + expected visual diffs + LoginTiles lint). After the fix and `--update-baselines`: pass 201, fail 1 (LoginTiles raw colour, fixed afterwards, not re-run), untested 5 (pre-existing, not present in build).
- Baselines committed (cause: AI button/estimate chip in the bar): mirage for browser, combined, convert, jobs, library, split, video, music; music light and hc. All others restored with `restore-baselines.mjs`.

## Not done
- Shots at 1440x900 (mirage/light/hc) of Video advanced, Combined, Music, Home.
- Click-through of the AI toggle and estimate chip in the live app.
- Help page mention of the AI button.

Agent: Claude
