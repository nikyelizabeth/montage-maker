# FIX-UX-DAW-CARRY-5-review: Music mixer / Piano roll pop-out fixes
Agent: claude-opus
Result: done

Journey status: Music pop-out stage complete, no regression: open from Window menu → edit → Undo/Redo in the pop-out (new) or editor → Dock back.

Full report: planning/reports/FIX-UX-DAW-CARRY-5-review.md (difference table, real test output, shots, decisions, deviations).

Summary: one pop-out title "<Panel> — <project> • Unsaved" with Undo/Redo/Dock back flush right (music pop-outs gain Undo/Redo); mixer pop-out strips widen with Master pinned right, faders grow with height, active M solid like the track header; piano pop-out grid fills the window, single toolbar label, "1 note" plural; slim docked mixer placeholder returns the width to the arrangement; InfoTip hint for main-window-only controls; pop-outs no longer overflow at 125-200 % UI scale (100vh → 100%). Harness: carry5-music-popout 23/23, carry5-piano-popout 19/19, carry5-fix-shots 21/21. Focused tests 83/83; full npm test all pass except the pre-existing qaUi RenderMixDialog raw-controls failure (baa62900); build OK.

Follow-up: planning/queue/34541b-UIREVIEW-DAW-CARRY-5-review2.md (independent review).
