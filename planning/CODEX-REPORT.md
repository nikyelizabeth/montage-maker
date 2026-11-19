# UIREVIEW-R14-fit-to-length-ui
Journey status: the new stage "make the song end with the video" works in the builder's harness (15/15 in 7 themes + 150 %). This review found no regression.
Agent: claude-opus
Result: done. Verdict FAIL (0 high, 3 medium, 6 low). Full report: planning/reports/UIREVIEW-R14-fit-to-length-ui.md
- M1: the variation cards show the edited song length, not the result. On a 0:32 video, "0:40 · Fades out" does not say the song fades at 0:32.
- M2: the "Keep this part" strip is 23 unlabelled cells with one join line. It shows no bar numbers or times, does not mark the removed range, and cannot be used by keyboard.
- M3: the busy, error, disabled-entry, kept-part, nudge-disabled and Play/Stop states were never shot.
- Low: the target row is misaligned; "Target …" is shown twice; the beat-nudge buttons look like plain text; the cards leave the right quarter empty; the video path selects "8 s silence" first (planner order, recorded only); the clip menu holds only one entry.
- PATENT E passes: the name is right, there is no edge-drag and there are no sliders. All 24 shots were Read; every theme is readable.
- Fix task queued: planning/queue/0200a6b1a-FIX-R14-fit-to-length-ui-review.md. Per the loop cap, no second review follows.
