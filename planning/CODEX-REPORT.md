# CODEX-REPORT: FIX-UIREVIEW-DAW-D17d-export-dialog (Agent: claude-opus)

Result: done. Full report: planning/reports/FIX-UIREVIEW-DAW-D17d-export-dialog.md

Journey: Music Studio > Mix as audio file (stems and single mix, 4 formats) still passes (harness passAll true).

- Render button is now the shared primary (`kind="primary"`, filled brand pink); Cancel stays secondary.
- "?" popover moved onto the "Sample rate … (project)" line (shared Dialog has no header slot); no lone row.
- Stem count has a hover reason: muted, empty and unsoloed (when soloing) tracks are skipped (matches audibleStemTracks); help page + popover say the same.
- Help image docs/help/music/images/export-stems-dialog.png refreshed.
- Tests: typecheck clean; qaUi 10/10; npm test 3073 tests, 3072 pass, 0 fail, 1 skipped; build OK; harness daw-d17d-stems passAll true.
