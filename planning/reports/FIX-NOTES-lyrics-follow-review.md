# FIX-NOTES-lyrics-follow-review

Agent: claude-opus
Result: done
Source finding: planning/reports/UIREVIEW-NOTES-lyrics-follow.md (#1 medium, #6 low). Boards: ProjectNotes.png, ProjectNotes-light.png.

## What / why
1. **Lyrics actions are now a footer pinned to the bottom of the Notes panel** (finding #1, medium). `Insert current time` and `Sync to arrangement` moved out of the document view (inside the scrolling `.notes-body`) to a sibling `div.notes-lyrics-actions` (`data-testid="notes-lyrics-footer"`) rendered after `.notes-body` in the panel's flex column. It shows only on the Document tab for a Lyrics document. `.notes-lyrics-actions` is `flex: none` with a `var(--border)` top edge and a `var(--panel)` background (tokens only). `.notes-body` keeps `flex: 1; min-height: 0; overflow: auto`, so the follow list and editor scroll above the footer, and the footer stays visible however many timed lines the document has. It works docked and undocked: `FloatingPanel` renders the children straight into the `.notes-panel` flex column. The Buttons, test ids, titles, disabled state and `insertCurrentTimeInNotes(music)` call are unchanged.
2. **Current line no longer bold** (finding #6, low). Removed `font-weight: 600` from `.notes-lyrics-follow li.is-current`. The pink edge and tint stay, so the line no longer reflows as the playhead moves.

Touched modules: renderer Notes panel (`src/renderer/src/components/notes/NotesPanel.tsx`, `lyricsFollow.css`), `test/notesLyricsFollow.test.tsx`, `docs/MAP.md` (regenerated). No command, shortcut, store or contract change.

## Commits
- see CODEX-LOG / Output line (single commit: checkpoints 1+2 are one bounded CSS/JSX change, plus report)

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/notesLyricsFollow.test.tsx test/notesPanel.test.tsx` → tests 16, pass 16, fail 0. The new test "Lyrics actions are a footer pinned outside the scrolling body (visible at 1366x768); current line is not bold" checks that `notes-insert-time` and `notes-sync-arrangement` are inside the footer, that the footer is not inside `.notes-body`, is its sibling and comes after it, that there is no footer for Notes documents or on the Documents tab, that the CSS has `flex: none` and `var(--panel)`, and that there is no `font-weight` on `.is-current`. Existing focus/caret and own-undo-step tests still pass.
- UI gate (AGENT-PROMPT rule 8) `test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts` → tests 113, pass 113, fail 0.
- `npm run typecheck` → clean (tsc --noEmit, no output).
- Full `npm test` → tests 7618, pass 7606, fail 0, skipped 12, cancelled 0.
- `npm run docs:map:check` was stale → `npm run docs:map` regenerated (3278 inventoried files).

## In-app evidence
Harness paused (planning/NO-APP-HARNESS exists). No app shots. Layout arithmetic: the docked panel is a flex column at full window height (top 48px, bottom 0) made of the head, the create row, `.notes-body` (flex 1, min-height 0, scrolls) and the footer (flex none). The footer is never part of the scrolled content. At 1366x768 with 8 or more timed lines (follow list up to 40vh ≈ 307px, editor at least 240px), the overflow scrolls inside `.notes-body`, and the footer stays at the bottom edge of the panel inside the window.

## Difference table
| element | board | app | status |
|---|---|---|---|
| Insert current time / Sync to arrangement | footer pinned to the panel bottom | footer `notes-lyrics-actions` outside the scrolling body, `flex: none`, `--panel` background, border-top | fixed |
| Current line weight | regular, pink edge + tint | regular, pink edge + 16% tint | fixed |
| Lyrics shown twice (follow list + editor) | read view only | both (parent decision D1) | accepted deviation (manager decision) |
| Section ↔ arrangement headings, "↳ arrangement … bars" row | shown | not shown | MISSING: later NOTES slice (manager decision) |
| Sync to arrangement enabled | enabled | disabled with truthful tooltip | MISSING: not built; never faked (manager decision) |
| Lyrics badge colour | pink pill | `Badge tone="accent"` | unchanged: builder's judgement; kept the shared accent tone so the Notes and Lyrics badges match |
| Light theme | light board | tokens only | unverified by shot (harness paused) |

## Follow-ups / deviations
- Codex decision: the follow-up re-review already exists, queued by the manager as `planning/queue/2170a03b-UIREVIEW-NOTES-lyrics-follow-b.md` (Depends: FIX-NOTES-lyrics-follow-review). I did not write the duplicate `planning/queue-hold/2170a03b-UIREVIEW-NOTES-lyrics-follow-fix.md` because two re-reviews would break the one-FIX-one-re-review cap.
- Shots for ProjectNotes / ProjectNotes-light with 8+ timed lines at 1366x768: to take when the harness resumes (reviewer or polish).
- Pre-existing dirty files from before this session were not committed: `src/renderer/src/styles.css` (nodecomp design-check-allow comments), `src/renderer/src/components/nodecomp/nodeEdit.ts`, `test/ui/baselines/*`, and many `planning/` files.
