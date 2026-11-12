# FIX-UIREVIEW-UX-home-today-card

Agent: claude
Result: done
Commit: see CODEX-LOG line / git log (subject "FIX-UIREVIEW-UX-home-today-card")

## What / why
Fixes items 1-3 of planning/reports/UIREVIEW-UX-home-today-card.md (item 4, duplicate Jobs/Library cards, left to the registry dedupe pass per Manager decisions).
Touched: `src/renderer/src/components/HubView.tsx`, `src/shared/homeLayout.ts` (new `homeTodayOrder`), `src/renderer/src/styles.css` (hub-storage selectors only), `test/homeTodayCard.test.ts`, `planning/app/checks/ux-home-today-card.mjs`, `docs/MAP.md` (regenerated).

1. **Today position.** Home sections use CSS order `index*2`; the Today card takes the odd slot after Recent projects (`homeTodayOrder`). Today is not part of the saved `order`, so no layout migration: every saved layout just gets Today after Recent. Customize hide/reorder unchanged.
2. **Storage card.** Proportion bar (proxies / cache / renders, tokens `--accent`, `--accent-2`, `--muted`), one summary line, ONE primary "Clean up N safely..." button. One `window.confirm` lists the three categories with sizes, then the existing `storage.clear` runs per kind (never `backups`, never source media). Disabled "Nothing to clean up" at 0 B. "Storage details..." kept.
3. **Disabled contrast.** Disabled clean-up button: opacity 1, `--muted` text on transparent with `--border` outline; HC uses `--text`.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/homeTodayCard.test.ts test/homeLayout.test.ts`: 13 tests, 13 pass, 0 fail.
- Full `npm test`: tests 3757, pass 3754, fail 0, skipped 3. `npm run build` ok. `npm run docs:map` regenerated.
- In-app harness (`planning/hw.ps1 check planning/app/checks/ux-home-today-card.mjs`): all PASS incl. "Today directly after Recent, before Tools" (todayTop 534.5, todayBottom 688.7, toolsTop 704.7, vh 900) and "Today card fully visible without scrolling at 1440x900".
- Not run: 1366x768 harness shot (only 1440x900 measured); the 0 B state is the only Storage state shot (fresh profile has nothing to clean), the non-zero path (confirm + clear) is covered by the source-level test, not clicked in-app.

## Screenshots
planning/app/shots/fixtures/home-today-card.png, home-storage-card.png, home-storage-card-mirage.png, -light.png, -hc.png.

## Difference table (board HomeV3 vs app)
| element | board | app | status |
|---|---|---|---|
| Today placement | under Recent, fully visible | directly under Recent, whole 3-row card visible at 1440x900 | fixed |
| Storage card | colour bar + summary + one Clean-up button | bar + summary line + one "Clean up N safely..." (shows "Nothing to clean up" disabled at 0 B) | fixed; bar empty at 0 B |
| Bar includes media total | board bar also shows Media | app bar only shows cleanable categories (never source media) | intentional: no media size is read by the storage API |
| Disabled button | n/a | readable outline/text in Mirage, Light, HC | fixed |
| Today row 3 label | "export 9:16 size" | "Up to date" | fixture data, intentional |
| Jobs/Library duplicate cards | n/a | unchanged | deferred (registry dedupe pass) |

## Follow-ups
Queued `planning/queue/3554h1b-UIREVIEW-FIX-UIREVIEW-UX-home-today-card.md` (one-round cap).
Unrelated pre-existing dirty files in the tree (planning/*, docs) were not touched or committed.
