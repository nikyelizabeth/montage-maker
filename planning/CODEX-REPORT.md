# FIX-R14-fit-to-length-ui-review
Journey status: Music Studio "Fit to length" and Video "Fit music to video" stages unchanged and complete (Find → pick → keep part → Play/Stop → Apply, one Ctrl+Z restores; harness 24/24 in 7 themes + mirage 150 %).
Agent: claude-opus
Result: done
Full report: planning/reports/FIX-R14-fit-to-length-ui-review.md

- M1 cards state the result at the target: "0:40 · Ends exactly", "0:32 · Fades out (song 0:40)", "0:24 · 8.0 s silence" (wording only, planner untouched).
- M2 bar strip: ruler (bar + time every 4 bars), join left-out range hatched, keyboard listbox of bar cells (arrows, Shift-extend, Enter/Space, Delete, Esc), aria-labels per bar; pointer drag kept; no edge-drag, no sliders.
- M3 harness shoots busy, error (>6 h), disabled entry with tooltip, kept part, nudge at edge, Play→Stop.
- Low: labels share one row (100 % and 150 %), stale-target note only, bordered nudge buttons, cards fill the row. L4/L6 per manager decision.
- Tests: typecheck clean; fit tests 11/11; full npm test 6115 tests, 6105 pass, 0 fail, 10 skipped; build ok; help page + 2 images, offline help, MAP.
