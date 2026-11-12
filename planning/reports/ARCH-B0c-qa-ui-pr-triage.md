# ARCH-B0c-qa-ui-pr-triage
Agent: Claude
Result: partial (axe regression fixed and verified; baseline refresh waits for manager sign-off)

## What / why
B0b left `npm run qa:ui` (pr matrix) at FAIL 125 / blocking 94. Triage below. Key finding: the harness runs the BUILT app (`out/`), so the earlier B0c axe fix (commit 930e289c, LibraryView `ariaLabel` now contains the visible text) only shows after `npm run build`.

## Run evidence
- Before rebuild: `Checks: 688 | pass 546 | fail 125 | untested 17 | blocking 94`
- After `npm run build` + `npm run qa:ui`: `Checks: 688 | pass 552 | fail 119 | untested 17 | blocking 88`
- The 6 axe `label-content-name-mismatch` rows (.library-switcher, library x mirage/light/hc x 1366/1920) now pass. No a11y rows remain failing.

## Classification of the 88 blocking rows (planning/reports/qa-ui-1.6.8.md)
| Group | Rows | Verdict | Evidence |
|---|---|---|---|
| axe label-content-name-mismatch | 6 | real regression, FIXED | rows gone after rebuild |
| @150 "screenshot size differs from baseline" | 72 (all pages, 3 themes, 1366+1920) | stale baselines (size mismatch cannot be a 2% pixel issue; baselines predate the current @150 window sizing). Not refreshed: needs sign-off. | report rows |
| home-* 1366/1920 @100 (8-10% px, region = top bar) | 4 | stale baseline: Read baseline + current shot of home-mirage-1366x768@100; differences are tab "Split" -> "Split / Trim" and search placeholder "Search proje..." -> "Search...". Deliberate label changes. | test/ui/baselines/home-mirage-1366x768@100.png vs planning/app/shots/qa-ui/ |
| library-* @100 (2-5% px) | 6 | stale baseline (same top-bar label change shifts the layout; region is library switcher area). Not individually image-checked beyond home. | report rows |
| video/music/combined/split/dialog @100 (0.2-1.4% px, strip y35-65) | ~30 | stale baseline: studio bar strip only (page selector work). Not refreshed. | report rows |

Hence 0 rows classified as unexplained real regressions beyond the axe fix.

## Not done / needs manager
- Checkpoint 3 (refresh baselines, 0 blocking): NOT done. No manager sign-off exists for the studio-bar/label changes, and the rules forbid refreshing without it. `git status test/ui` is clean (no baseline rewritten). Manager: sign off, then run `npm run qa:ui -- --update-baselines` limited to the rows above and `node planning/app/restore-baselines.mjs`.
- The @150 size mismatch deserves one look by whoever refreshes: confirm the baseline size is the outdated one, not the app window.

## Manager: delete
- `src/renderer/src/thumbRefreshBus.ts` (untracked, unused duplicate of tracked `src/renderer/src/store/thumbRefreshBus.ts`). It makes `npm run lint:boundaries` FAIL ("new layer violation ... outside a known layer folder"), seen in planning/logs/autocheck-A-20261110-094533.log. Deleting it clears that failure; nothing imports it. I cannot delete files.

## Tests
- `npm run build`: succeeded. No source change in this session; no unit tests re-run.
