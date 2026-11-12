# FIX-DAW-E6c-review
Agent: claude-opus
Result: done
Journey status: Music Studio "find what causes dropouts" still passes (panel opens, figures, sort, log, Close); no regression.
Summary: Performance panel review fixes. The dialog stays 760 px wide (Dialog L) whatever the figures show. There is a visible "Sort by" caption through the new shared SegmentedControl `showLabel` option. With 21 rows and 5 log entries, the table and dropout log are separate focusable scroll areas, so the summary, cores, sort row, first rows, Dropouts header and Close all stay in the 1366x768 window at 100 % and 150 %. Core bars use the ok tone below 70 % and warn at or above it, there is a "Load per core" heading, and the "<1 %"/"0 %" rule is documented. harness:perf 25/25 (100 %) and 26/26 (150 %, axe 0 in the worst case); perfPanel 4/4; npm test 4106 tests, 4103 pass, 0 fail, 3 skipped; build ok; typecheck ok. Full report: planning/reports/FIX-DAW-E6c-review.md.
