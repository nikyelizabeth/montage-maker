# FIX-R14-beats-overlay-import-review

Agent: claude-opus
Result: done
Journey status: Music Studio sample beat strip - select / add / move / delete / make bar start works with a real mouse; no journey stage regressed.

Full report: planning/reports/FIX-R14-beats-overlay-import-review.md

- HIGH fixed: a mouse press + click on a beat now leaves it selected (unit test + harness), second click deselects, a drag keeps the moved beat selected.
- Selection dropped whenever the beat list changes (undo, Halve, ...).
- Strip fully visible inside the More popover in all 7 themes + 150 % (harness 15/15 each); shared usePopoverPlace no longer resets the popover's scroll to the top; Sampler panel `min-width: 0`.
- Density: Zoom Fit/2x/4x/8x + minimum 10 px per beat, scroll inside the strip.
- Low: dotted onsets, inset focus ring, "Make bar start", undo title; help page + image + COVERAGE updated.
- Tests: typecheck clean; musicAnalysisPanel 6/6; full npm test 6008 pass / 0 fail / 10 skipped; build ok; docs:map regenerated.
- Not done: Sampler zones table wider than the popover (outside scope); selected vs bar colour alike in Mirage/Pink (low).
- Follow-up: planning/queue/0200a1b1b-UIREVIEW-FIX-R14-beats-overlay-import.md
