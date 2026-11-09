# UIREVIEW-DAW-D16b-review2 — re-review of the piano roll More popover (real-time bounce controls)
Agent: claude-opus
Result: done
Verdict: FAIL (0 high, 1 medium, 3 low)

Journey status: Music Studio Freeze/Bounce (offline + real-time) works, no regression; all controls reachable at 1366x768 / 125 %.

N1 (clipping) fixed, N2/N3/N6 fixed, N4 accepted decision. New medium N8: the popover stays where it opened when its anchor (piano-roll toolbar More) scrolls out of view. That happens in every shot except the remount shot, and in the help image: it covers the lower panel's Collapse button (1366) or the MIDI Editor tab row (1280), and the toggle that closes it can't be seen. usePopoverPlace re-places only on open/resize. Lows: help image shows that state (N9); no re-measure when the status row appears (N10, from code). Usability otherwise fine (registry commands, focus, labels, tiers).

Evidence: all 13 rt-bounce shots + help image Read (no product code changed, no commands run besides git).
Full report: planning/reports/UIREVIEW-DAW-D16b-review2.md. Follow-up: planning/queue/3452b1d1-FIX-UX-DAW-D16b-review3.md (Opus), then review 3452b1d2-UIREVIEW-DAW-D16b-review3.
