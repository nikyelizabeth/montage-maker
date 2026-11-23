# CODEX-REPORT: FIX-NOTES-lyrics-follow-review

Agent: claude-opus
Result: done

Journey status: no journey stage changes. This is a Notes panel layout fix. Harness paused.

Full report: planning/reports/FIX-NOTES-lyrics-follow-review.md

- Lyrics actions (Insert current time, Sync to arrangement) are now a footer pinned below the scrolling `.notes-body` (flex none, `--panel` background, border-top). The buttons, test ids, titles and disabled state are unchanged. The footer shows only for a Lyrics document on the Document tab.
- The current lyric line is no longer bold. The pink edge and tint stay.
- Tests: notesLyricsFollow + notesPanel 16/16; UI gate 113/113; typecheck ok; npm test 7618 tests, 7606 pass, 0 fail, 12 skipped; MAP regenerated.
- The re-review already exists (planning/queue/2170a03b-UIREVIEW-NOTES-lyrics-follow-b.md), so no duplicate was written to queue-hold.
