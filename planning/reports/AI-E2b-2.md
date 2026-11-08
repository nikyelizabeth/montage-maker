Task: AI-E2b-2 · Result: done

Changes:
- `src/main/index/semantic.ts`: `refineNearDuplicates` (cosine confirmation of hash groups, `NEAR_DUP_COS` 0.92), `orphanVectorIds`, `usableVectors` (old-model vectors not usable).
- `src/main/library/embedder.ts`: `pick` prunes orphan vector records once per loaded set and rewrites the file (closes E2a's deferred orphan pruning).
- `test/embedder.test.ts`: +5 tests (refinement, stale/orphans, pruning persisted, cut vector file -> damaged and re-embedded, lock between embed and save writes nothing).
- `docs/HANDOFF.md` (Completed + Verification log), `docs/CHECKLIST.md`.

Commits: 8a0d959 AI: E2b-2: stale logic, orphan pruning, near-duplicate refinement, lock/crash tests

Checks: `npm run typecheck` clean. `test/embedder.test.ts` 17/17. Full `npm test` / build not run (not a stage end).

Agent findings: none consulted.

Deviations / open questions:
- The plan row gives no thresholds; used cosine 0.92 on mean vectors (untuned on real media).
- "Kill during write" is covered by the atomic write plus a truncated-file test, not a real process kill.
- Members without a vector are left out of refined groups (hash-only groups remain from `groupNearDuplicates`).
- No SECURITY.md change (no security surface changed).

In-app checks: none (no UI behaviour; embedding phase is unreachable in the app until S1 sets the level).

Manual checks needed: none.
