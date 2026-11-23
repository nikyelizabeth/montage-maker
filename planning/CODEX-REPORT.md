# CODEX-REPORT: NOTES-timeline

Agent: claude-opus
Result: done

Journey status: Music / Music Video can now carry point and region notes on a NOTES lane; clicking one jumps the playhead. Video can put a note over a clip (range marker) with a tag on the clip row that jumps there. No passing journey stage changed. Harness paused.

Full report: planning/reports/NOTES-timeline.md

- Music: thin NOTES lane under the ruler (store/timelineNotes.ts + components/notes/NotesLane.tsx). Region bars and point chips; click jumps, double-click / F2 edits (type, status, text, Delete); "+" adds at the playhead or over the loop range. One undo step per edit; the contract's cleaner and `requires: ['project-notes']` stamp apply. The lane is hidden by default until the song has notes (beginner chrome stays the Notes button).
- Video: clip notes reuse the existing Marker model (no new project field). A tag sits on the clip row the note marker spans; click jumps, double-click opens Markers. Local command "Note on clip…".
- Held commands: notes.toggleLane, notes.addTimelineNote, notes.nextTimelineNote, notes.clipNote (no arguments, never note text).
- Tests: notesTimeline 6/6; UI gate + notes tests 0 fail; npm test 7624 tests, 7612 pass, 0 fail, 12 skipped; typecheck ok; build ok; ui:inventory complete; MAP current.
- UIREVIEW 2170a05a-UIREVIEW-NOTES-timeline already waits in queue-hold; no new queue file.
