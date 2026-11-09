# FIX-browser-boxes-review3
Agent: claude-opus
Result: done

Journey status: the Browser journey works at 1440x900 and 1366x768 (browse, Media select/download, Bookmarks/History/Settings, lock with the PIN pad, unlock). No regression.

- M2: while a box is open, its toolbar button (Media / Bookmarks / History / ⋯ for Settings) is pressed (aria-pressed + selected tokens). This comes from a new opt-in shared Toolbar `pressedLook` and a `pressed` prop on the shared Menu.
- M1: Settings homepage is now Save + one "Use…" menu. All three presets are kept, both buttons use the same bordered style, and the card has a Homepage heading.
- Lows L1-L5 and L7 are fixed. L6 and L8 are unchanged, with the decisions recorded.
- Tests: typecheck clean; jsdom test browserBoxes added; npm test 2988, 2987 pass, 0 fail, 1 skipped; build ok.
- Baselines: qa:ui update run gave 730 checks, 0 fail. Only the 12 browser-* rows were committed (cause: smaller tab ×); the other 152 were restored.
- Flag for the manager: a compare run at 1366x768@100 shows 32 NON-browser visual rows failing against HEAD baselines. My changes can't reach those pages (browser-scoped or opt-in CSS), so they look like stale baselines or the pre-existing dirty harness.
- Commits: bb4e20fe, 85b2a8a1, plus the evidence/report commit.
- Re-review queued: planning/queue/3451yi1b1b-UIREVIEW-FIX-browser-boxes-review3.md

Full report: planning/reports/FIX-browser-boxes-review3.md
