# FIX-UX-clip-alternates-badge-review
Agent: claude-opus
Result: done
Journey status: Video editing journey unchanged; clip alternates now visible in Advanced filmstrip rows.
Summary: The alternates chip `n▤` and the stacked edges are drawn above thumbnails. The edges are wider, have a contrast outline and stay clear of the trim grip. Next/Previous music alternate is an undoable command (timeline.musicAltNext/Prev, and Alt+] when no clip is selected). Fixed a syncMusic bug that re-added a stacked take as a new piece.
Checks: clipAlternates 7/7, registry tests 47/47, full suite 0 fail, typecheck ok, build ok, harness ux-clip-alternates-badge 10/10.
Full report: planning/reports/FIX-UX-clip-alternates-badge-review.md
Follow-up: planning/queue/3554ec1b-UIREVIEW-UX-clip-alternates-badge-fix.md
