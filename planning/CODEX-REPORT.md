# FIX-UX-DAW-CARRY-5-review2: Music mixer / Piano roll pop-out fixes after review 2
Agent: claude-opus
Result: done

Journey status: Music pop-out stage complete, no regression: open from Window menu → edit → Undo/Redo in the pop-out or editor → Dock back.

Full report: planning/reports/FIX-UX-DAW-CARRY-5-review2.md (difference table, real test output, shots, decisions).

Summary: mixer pop-out Master sits directly after the last strip (gap 8 px, free width to its right; 16 strips scroll with Master visible); pop-out header buttons 24 px with a 4 px inset; piano pop-out "?" at the end of the toolbar ("Piano roll help"); piano pop-out keeps >= 10 rows at 150 %; Tab walk + focus-vs-lit-M evidence. Harness: carry5-music-popout 30/30, carry5-fix-shots 21/21, carry5-piano-popout 19/19. Focused tests 35/35; full npm test all pass except the pre-existing qaUi RenderMixDialog raw-controls failure; build OK.

Follow-up: planning/queue/34541b2-UIREVIEW-DAW-CARRY-5-review3.md (independent review).
