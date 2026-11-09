# FIX-UX-DAW-D16b-review2 — More popover placement + bounce-control lows
Agent: claude-opus
Result: done

Journey status: Music Studio Freeze/Bounce (offline + real-time) complete, no regression; at 1366x768 and 125 % the whole piano-roll More popover is visible without scrolling.

N1 fixed with the shared usePopoverPlace (fixed, inside the window, flips above, own scroll only if the window is too small; z 30 under toasts). N2 Sampler on its own row. N3 Mode label dims with its disabled list (token). N4 checked, no HC token change (WCAG-exempt, no theme rule). N6 status/Cancel/elapsed come from the instrumentBounce store and survive a remount; chosen Mode kept per track for the session (the remount reset it to Offline before).

Evidence: typecheck ok; listed tests 17/17; npm test 3032 tests, 3031 pass, 0 fail, 1 skipped; build ok; harness rt-bounce 51/51 (all shots Read); docs:map regenerated; help image re-copied.
Full report: planning/reports/FIX-UX-DAW-D16b-review2.md. Follow-up: planning/queue/3452b1d-UIREVIEW-DAW-D16b-review2.md (Opus re-review).
