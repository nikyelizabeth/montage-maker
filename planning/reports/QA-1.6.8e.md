# QA-1.6.8e cursor hover

Agent: claude
Result: done

## What / why
The real OS cursor resting on the app window gave hover states and tooltips that the baselines lacked (8 rows at 1920x1080@150), and other baselines had captured stale tooltips / clock text.

## Harness changes (planning/app/checks)
- `lib/fresh.mjs`, `lib/profiles.mjs`: before each screenshot a CDP `Input.dispatchMouseEvent` mouseMoved to (-1,-1) parks the pointer outside the content. This alone removed the 8 hover rows.
- `qa-ui-harness.mjs`: per theme it injects a harness-only style hiding the app's own tooltip layer (`.tip-pop`, src/renderer/src/help/tooltips.ts; the Profile "Your name" tooltip is this layer, not a native title) and a fixed `Date` (2026-11-08 08:01) in the editor page so the greeting and home clock are stable.
- A text mask for the clock / CPU / Disk text was tried and dropped: it differs from every unmasked baseline and would force a whole-matrix refresh. Thresholds unchanged.

## Baselines refreshed (deliberate, cause: stale tooltip/clock in the old baseline)
- @1920x1080@150: browser-mirage, player-mirage.
- @1366x768@100: profile x3, browser-mirage, player-mirage, home-hc, dialog-command-search-hc, player-hc.
- @1366x768@150 and @1920x1080@100: profile x3, browser-mirage, player-mirage.
`restore-baselines` run after each commit; no dirty baseline left.

## Evidence
- Two consecutive `--only=1920x1080@150` pr runs after the fix: 0 fail (second run after the baseline refresh: pass 163, fail 0, untested 5).
- Full pr matrix before the refresh at the other scales: 18 fail (all the stale-baseline rows above). After: `Checks: 730 | pass 725 | fail 0 | untested 5 | blocking 0`, Result PASS.
- Untested (unchanged): login, live, capture, image, documents (not present in this build).

## Commits
d3b1360d, cfd1999a, 1532c129, aa5478cf (+ report commit)

## Notes / follow-ups
- The browser row URL contains a changing `?zx=` value (0.2% borderline at 1920@100 earlier); not flaky now but could be masked later.
- Not done: none.
