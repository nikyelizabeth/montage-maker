Task: AI-S1 · Result: done

Changes:
- `src/main/index/semantic.ts`: `rankByMeaning` (best vector per item, floor 0.2, band 0.08, max 60, ties by id), `QueryCache` (last 20, zeroed on clear), `normaliseQuery`.
- `src/main/library/embedder.ts`: `Embedder.search(store, text)` (open areas only, `usableVectors`, query cached per model key) and `dropQueries()`.
- `src/main/index.ts`: `embedder` kept in a const; new channel `library:similar`; `dropQueries()` in the lock hook.
- `src/preload/index.ts`: `library.similar(text)`.
- `src/renderer/src/components/LibraryView.tsx`: debounced (350 ms, 2+ chars) request; word matches first, then a "Similar items" section that also respects the other filters; selection and counts include both.
- `test/search.test.ts` (new, 6 tests).
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/spec/2026-11-02-ai-plan.md` ("Changes during build").

Commits: d684ae3 AI: S1: search by meaning in the Library

Checks:
- `npm run typecheck`: clean.
- `test/search.test.ts` 6/6, `test/embedder.test.ts` 17/17, `test/decoy.test.ts` 2/2, `test/windows.test.ts` pass.
- One failure on the way: adding `library:similar` to the decoy reply list broke the decoy channel-count test, so I removed it. Default deny already refuses the channel in a decoy session.
- Full `npm test` / `npm run build`: not run (S1 is not a stage-end row).

Agent findings: none consulted.

Deviations / open questions:
- Query is embedded as "a photo of <query>", matching the vocabulary prompt.
- The 0.2 floor and 0.08 band are estimates for CLIP B/32. V2 should tune them on real media.
- Search by meaning only works while Smart indexing is on and the model is installed. Otherwise the Library search is unchanged.
- The plan's "locked domains empty not counted" is met: only open, unlocked areas are searched.

In-app checks: none. The search model is downloaded by the app at run time, which an unattended run cannot do, and the Smart level can't be chosen in the UI yet. The UI was not seen on screen.

Manual checks needed:
- With the model installed and Smart indexing on, type a word (e.g. "dog") in the Library search. Word matches should come first, then a "Similar items" header with related items.
- Lock a protected area. Its items should disappear from the similar list.
- Check that the Similar items thresholds feel right (not too many, not too few).
