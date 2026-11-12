# UX-clip-alternates
Agent: Claude
Result: partial

## What
Alternates stacked on a video clip, stored in the project and driven through the command registry.
- `src/shared/montage/alternates.ts` (new): add / cycle (ring, either direction) / select / remove / pick-final / clean, limit 12. The clip's own `sourceId`/`in`/`title` hold the ACTIVE choice, so preview and export need no change.
- `model.ts`: `ClipInstance.alts?`. `migrate.ts`: feature `'alternates'` in `KNOWN_FEATURES` and `deriveRequires` (older builds open but will not save over such files; projects without alternates stay freely editable).
- Commands `timeline.altNext` (Alt+]), `timeline.altPrev` (Alt+[), `timeline.altPickFinal` (Ctrl K); wired in `TimelineView` menuActs (keys work during playback); store ops in `clipEdits.ts` (one undo step each).
- Inspector group "Alternates" (shared `Select` + `Button`), timeline label mark `[n▤]`.
- Help: `docs/help/video/clip-alternates.md` + README link; command map doc, shortcut snapshot and UI inventory fixtures updated; MAP regenerated.

## Tests (real output)
- `clipAlternates.test.ts` 5/5 pass; commands, uiReachability, shortcutSnapshot, qaUi, help: 50/50 pass.
- `npm run typecheck`: clean.
- Full suite (dot reporter) before fixing fixtures: 2 failures only (shortcut snapshot, qaUi raw-controls 28>23); both fixed (shared Select/Button, fixture entries) and re-run green. The full suite was not re-run end to end after those fixes.

## Not done (queued as 3554ec-UX-clip-alternates-b)
- Music clips / Music Video alternates (vocal takes, music cues); currently video clips only.
- Stacked-edge drawn badge (text mark only), harness screenshots, in-app check of cycling during playback, export-parity test. No screenshots were taken; the Alt+] playback behaviour is untested in the app.

## Decisions
- Ring model with active choice in the clip (safest: no change to preview/export, older builds keep working).
- No menu row for the three commands (Command Search + shortcuts only).
Follow-ups: 3554ec-UX-clip-alternates-b (UIREVIEW to be queued by it).
