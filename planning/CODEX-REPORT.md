# UX-baseline-refresh-after-ui-batch
Agent: claude-opus
Result: done

Journey status: unchanged. Only baselines changed; there is no src diff.

- The qa:ui pr matrix failed 142 visual rows. I refreshed 117 of them; in every one, each difference is a signed-off 1.6.9 UI change (menu row merge, Music Video rename, one page selector on the left, estimate chips, Music bar + meter, AI button, navigation store) or comes from lane B's harness determinism inputs (missing-library fixture, fixed Date, CPU/Disk text, Media Player close).
- I held back 25 rows and queued fix task planning/queue/3451z86-FIX-qa-ui-unattributed-baseline-rows.md: 12 Video rows (preview transport disabled), 12 Player rows (new focus ring on "Open file(s)..."), and music-mirage-1366x768@100 (audio still "starting" when the shot was taken; this row is intermittent).
- Verification run: `Checks: 730 | pass 701 | fail 24 | untested 5 | blocking 9`. The 24 fails are exactly the held-back Video and Player rows. The run before the refresh gave `pass 583 | fail 142`.
- Full report with the attribution table: planning/reports/UX-baseline-refresh-after-ui-batch.md.
