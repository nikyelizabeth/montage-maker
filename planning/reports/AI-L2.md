Task: AI-L2 · Result: done

Changes:
- `src/shared/assistant/digest.ts` (new): `buildProjectDigest` (counts, media, scenes/panels/clips with ids, lengths, titles; no paths; protected assets omitted unless `allowProtected`), `cleanUntrusted`, `fence`.
- `src/shared/assistant/helpRetrieval.ts` (new): `rankHelp` / `helpContext`, top 3 Help topics by any-word keyword score, fenced.
- `src/main/ai/assistant.ts` (new): `Assistant` engine (Ask mode), `describeTools()` from `operationSchema()`, constrained `{answer}` JSON reply (server-side json_schema plus re-validation), limits (question 1000 chars, 10/min, one in flight, reply 3000 chars / 256 KB / 700 tokens, 120 s timeout), `cancel()`, `clear()`, in-memory history of 6 turns.
- `test/assistant.test.ts` (new): 11 tests, fake local http model server.
- `docs/HANDOFF.md`, `docs/CHECKLIST.md`, `docs/spec/2026-11-02-ai-plan.md` ("Changes during build"): updated.

Commits: 7a6a3ce AI: L2: assistant core (Ask mode)

Checks: `npm run typecheck` clean. `test/assistant.test.ts` 11/11 pass. Full `npm test` and `npm run build` not run (not a stage end).

Agent findings: none consulted.

Deviations / open questions:
- L1b ("gate for L2+") measurement is still pending; the task text waived it. The request shape for the real llama-server (`response_format` json_schema with strict, bearer key, `maxLength`) is untested against the real binary.
- The digest is a pure function fed by the caller (`isProtected` callback) instead of being built in the renderer as plan 2.5 says; noted in the plan.
- Not wired: no IPC channel; L3 must call `Assistant.clear()` on lock/decoy/profile switch and pass `allowProtected`.
- Protected clips are omitted without a count, so scene lengths still show a gap.

In-app checks: none (no UI or channel yet).

Manual checks needed: none for L2. After L1b, confirm the real model returns valid `{answer}` JSON and answers fit the 8192-token context with a large project.
