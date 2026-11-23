# FIX-ui-owner-pass-shell
Agent: claude
Result: partial (all four fixes implemented and tested; harness shots not taken)

## What changed
1. Home: coverage gaps are now a neutral `tone-info` chip (no yellow ⚠), shown once per item (Today row no longer repeats the label), with an explanation in the tooltip ("part of the song has no video clip under it"). "Editing this week" chip is hidden until there is real activity (no more "No activity yet"). Storage totals are nowrap parts in a wrapping flex row (no lone "0 B"). Continue card fallback is a calm panel-tinted block instead of loud orange (the poster cover was already used when `recentCovers` has one). Recent cards that share a title show the parent folder in the meta line (`folderHint`).
2. Library: root cause was `origin !== 'import'`, which counted Browser downloads (`origin: 'download'`) as "Finished exports". New `isFinishedExportAsset` (export | convert | split) in `src/shared/library.ts`, used by the place filter and the sidebar count. Test added in `test/library-ops.test.ts`.
3. Jobs: Hide app / Hide and lock are wrapped in a span whose tooltip says "Available while a job is running." when disabled; below 1600 px the toolbar's background-work group takes its own second row.
4. Export Advanced format list: removed the redundant `title={f.note}` on each row (the note is already visible; unavailable reasons are visible too).

## Touched
`HubView.tsx`, `HubRecentCard.tsx`, `LibraryView.tsx`, `BackgroundControls.tsx`, `ExportSetup.tsx`, `styles.css`, `shared/library.ts`, `shared/projectHealth.ts`, `test/library-ops.test.ts`.

## Checks (real output)
- `npm run typecheck`: clean.
- library-ops, projectHealth, homeTodayCard, libraryViewComplexityHelpers: 31 pass / 0 fail.
- qaUi + shortcutSnapshot + automation* + uiSecurity*: 113 pass / 0 fail.
- `npm test`: tests 7262, pass 7250, fail 0, skipped 12.

## Not done
- Harness shots (Mirage + Light at 2560x1440 and 1366x768) were not taken, so the visual result is unverified by eye. Follow-up: queue/1600t9f.
- Poster frame for the Continue card when no saved cover exists was not added (needs a cover source for unsaved projects).
