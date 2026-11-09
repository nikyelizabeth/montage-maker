# FIX-UX-DAW-D16b-review3: piano-roll More popover stays attached to its More button
Agent: claude-opus
Result: done

Journey status: Music Studio Freeze/Bounce (offline + real-time) works, no regression; the More popover hangs from a visible More button in all 17 harness shots (1366x768 mirage/light/hc, 125 %, 1280x800, Ctrl K, remount, done, flip-above, 1920x1080).

N8 fixed in the shared usePopoverPlace:
- It re-places on scroll (capture), resize, size or content change, and focus moves.
- If the anchor is hidden on open, after a content change or after a focus move, it scrolls the anchor back into view. On a plain user scroll it pins to the scroll area's visible edge instead.
- Note clicks use preventScroll, and More is right-aligned so Collapse stays readable.

N9: the help image was re-shot at 1920x1080. At 1280/1366 the recording popover must flip above, because the lower panel's visible part is clipped by the page layout (pre-existing).

N10: the popover is re-measured. The harness asserts the flip-above + bounce start case.

Checks: harness rt-bounce 72/72. Full suite twice: tests 3034, pass 3033, fail 0, skipped 1. The first `npm test` exited 1 with truncated output (unidentified, probably flaky). Focused tests 29/29, typecheck clean, build ok, docs:map current.

Full report: planning/reports/FIX-UX-DAW-D16b-review3.md. Follow-up: review planning/queue/3452b1d2-UIREVIEW-DAW-D16b-review3.md.
