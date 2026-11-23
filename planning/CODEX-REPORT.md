# CODEX-REPORT: NOTES-panel

Agent: claude-opus
Result: done

Full report: planning/reports/NOTES-panel.md

Journey status: Music / Video / Music Video: you can now take notes and lyrics beside the studio without leaving it. No existing stage changed.

Summary: The Notes panel opens from a studio-bar Notes button (at 1440 px and wider) or from Ctrl K, and it can be docked or undocked. Esc closes it. + Notes and + Lyrics create text documents in the project's existing Documents block, so creating one is a single undo step, typing collapses into one undo step, and autosave and sealing are the project's own. In a protected project the documents are marked protected. All notes is disabled, and the lyrics-follow, lane and badge features are hidden until their slices exist. The three commands are held from automation, have no shortcut and take no arguments. Tests: notesPanel 6/6, UI gate 119/119, typecheck ok. The harness is paused, so there are no app screenshots.

Decisions: lyrics are tagged by document name, the panel overlays the studio instead of reflowing it, and the Notes button only appears at 1440 px and wider until the bar fit budgets it. Details and follow-ups are in the full report.
