# FIX-R14-exchange-ui-review
Journey status: Music Studio → stem exchange (save, open, one undo) passes end to end; harness exchange-ui 17/17 in mirage, light, hc and mirage 150 %.
Agent: claude-opus
Result: done. Full report: planning/reports/FIX-R14-exchange-ui-review.md
- #1 medium fixed: the progress view focuses Cancel (focus ring visible); Esc while saving cancels, back to the choices, no package folder left (harness-asserted).
- #2 medium fixed: protected paragraph replaced by the shared InfoTip next to Stem format (encrypted / opens only in Mirage unlocked / WAV; points to the help page); short "Encrypted package" label stays.
- #3 fixed: two-column grid, segments start at the same x. #6 fixed: `Opened "<title>": …` with a fallback.
- Tests: exchange 16/16; full npm test 6072 tests, 6062 pass, 0 fail, 10 skipped; typecheck + build ok.
- No new UIREVIEW (review-loop cap). No follow-up.
