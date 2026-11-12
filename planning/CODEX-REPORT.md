# UIREVIEW-DAW-E5a-fix: re-review of the plugin editor UI fixes

Agent: claude-opus
Result: done
Verdict: **PASS** (0 high, 0 medium open; 6 lows go to queue-hold polish)
Full report: planning/reports/UIREVIEW-DAW-E5a-fix.md

Journey: Music Studio, hosted plugin editor: open it, toggle dock/show from the slot row, use the list in Arrange and Mix, close it, and reopen it from Ctrl K. This works at 1366x768, 1440x900 and 1366x768 @150 % in all 7 themes. No crash and no stage regressed.

- M1 fixed: the first editor opens at the app window +80 on the app's display, and new ones cascade +32,+32 inside the workArea.
- M2 fixed: the Editor button toggles shown (pressed) ⇄ docked.
- M3 fixed: in Mix view the list is one compact row under full-width strips.
- L2-L5 fixed. L1 is not fixed: the Tools row is still half-cut at 1366 / 150 %.
- New lows: N1, the Mix view Add group / Add return buttons are half-cut at the list edge at 1366 / 150 % (same scroller cause as L1). N2, two different Dock tooltips. N3, aria-pressed combined with a flipping aria-label. N4, the @150 width needs a real display.
- Leftovers (L1, L6, N1-N4) are in `planning/queue-hold/3550a1c-POLISH-DAW-E5a-editor-ui.md`. No fix task was queued (review-loop cap).

Evidence: `hw.ps1 check planning/app/checks/uireview-daw-e5a.mjs` → `uireview-daw-e5a: 63/66 as expected` (3 NOTE = slot already running, nothing to refuse). I read 12 shots covering all 7 themes and 3 sizes. No code changed.

Manager: delete: planning/app/shots/uireview-daw-e5a-failure-*.png (3, stale, already listed by FIX-DAW-E5a-review).
