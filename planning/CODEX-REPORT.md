# CODEX-REPORT: NOTES-track-v2

Agent: claude-opus
Result: done

Journey: in Music Studio a track can carry several typed notes (Idea, Change later, Lyric, Instrument, Mix, Other; open/done). The open count shows as a badge on the track header and mixer strip; the badge and the Inspector "Notes" entry open the same popover (one undo step per edit). The legacy strip note is shown as its own row, never migrated or deleted.

Full report: planning/reports/NOTES-track-v2.md (fidelity table, decisions 1–4, test output, deviations).
Commits: see `git log --grep NOTES-track-v2`.
Tests: notesTrackV2 6/6, UI gate 113 / 0 fail, notes+mixer+arrangement neighbours 112 / 0 fail, full suite exit 0 after the command-map row (first run: 1 fail, command map missing notes.trackNotes), build ok, typecheck ok, MAP current. Harness paused.
Next: UIREVIEW 2170a04a-UIREVIEW-NOTES-track-v2 (queued).
