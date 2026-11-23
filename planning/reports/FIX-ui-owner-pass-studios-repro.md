# FIX-ui-owner-pass-studios-repro

Agent: claude
Result: partial

## Done
- Checkpoint 2 (stale banner): new `test/staleBanner.test.ts` (2 tests, pass). Banner predicate (`edited && generatedFrom !== recipeHash`) is absent after a hand edit and after reload, absent after an output-only change (fps), appears after a real recipe change (photoDuration) and clears on undo. No code change (manager: no speculation without a repro).
- Findings: no renderer or main code path probes media and sets `naturalDuration` on an already-loaded project (grep over src/), so "probe after load" cannot occur in the app; the second test documents that such a change would count as a recipe change (hash includes it). The only way to see the banner on load is a saved project whose `generatedFrom` no longer matches `recipeHash` (e.g. file written by an older hash version, or hand-edited); `store.load` does not restamp. Not reproduced from the owner's project, so left unchanged.

## Not done (moved to follow-up)
- Checkpoint 1: harness shots (Mirage/Light, 1366x768, 2560x1440, 5120x1440) not taken; I started an unrelated harness check by mistake and stopped it before it did anything (no shots written).
- Checkpoint 3 (1-item preview layout, DESIGN-DECISIONS entry): not reproduced.
- Checkpoint 4 (Documents status line to status strip): needs a shared toast/status hook; none exists.

## Tests
- `npm run typecheck`: clean.
- qaUi + shortcutSnapshot + automation + uiSecurity: tests 113, pass 113, fail 0.
- `staleBanner.test.ts`: tests 2, pass 2, fail 0.
- Full npm test not run (no CSS/source change).

Follow-up: planning/queue/1600t9e-FIX-ui-owner-pass-studios-repro2.md
