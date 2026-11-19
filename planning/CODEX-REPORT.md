# CE-entry-points-design
Journey status: no journey stage changed (design only, no src/ change).
Agent: claude-opus
Result: done — owner sign-off: needs owner (release does not wait)
Full report: planning/reports/CE-entry-points-design.md

- Audit: Quick (QuickView + recipe + scene templates), Story (Storyboard cards), Timeline (AdvancedView) and Home create cards all write the same `Project.arrangement`; no second editor or format.
- Boards: EntryHomeV1, EntryQuickV1, EntryStoryV1, EntryStoryTextV1, EntryTimelineV1, EntryHandoffV1 (+ 84 shots, 7 themes x 1366x768/1920x1080, in planning/designs/concept/entry-points/). Count 111 .dc.html = 111 .png = 111 canvas.json boards; INDEX.md updated.
- Recommendation: studio pill stays the only page selector; "Edit as: Quick | Story | Timeline" view switch in Video + Music Video; Home asks once and remembers (startMode); back-to-Quick keeps edits by default.
- Held build task: planning/queue-hold/3799a21b-CE-entry-points-build.md (Status: held (owner sign-off)).
- Deviation: scripts/shoot-mockup.cjs got an optional `--out=<file.png>` (single shot) to name board PNGs; default unchanged.
