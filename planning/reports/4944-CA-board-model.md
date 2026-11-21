# 4944-CA-board-model
Agent: Claude
Result: partial (pure model done and validated; storage wiring deferred, see below)

## What
- CP1 audit: `src/shared/documents/model.ts` is pure types/validators, imported only by `src/shared/sendTo.ts`; it is not wired to project persistence. Extension point: a board is the content of one `DocumentRecord`; board module sits beside it.
- CP2: new `src/shared/documents/board.ts` (cards, positions, links, stable card/asset ids, order separate from ids, `saveVersion`, `loadBoard` with newer-format refusal, unknown-field retention, locked/foreign-profile denial, broken links reported not dropped, thumbnails only as sealed refs, `boardIndex` profile-local entries). New `test/boardModel.test.ts`.
- `docs/MAP.md` regenerated; HANDOFF line added.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/boardModel.test.ts`: tests 10, pass 10, fail 0.
- `npm run typecheck`: clean.
- `npm test` x2: tests 6395, pass 6385, fail 0, skipped 10 (both runs). One extra attempt with an appended `--test-reporter=dot` exited 1 because of that flag, not a test; the two plain runs are the evidence.
- `npm run build`: built.

## Not done / follow-up
- Encrypted thumbnail and index persistence via the protected stores and atomic versioned file writes need the document layer wired into project storage (project format change, G-DOCS/G-MIGRATE). Not started; no fake storage added. Follow-up needs an owner/manager gate decision.
- No UI, no commands/ops registered (no editor exists yet).
