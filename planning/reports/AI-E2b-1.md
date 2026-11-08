Task: AI-E2b-1 · Result: done

Changes:
- `src/main/library/embedder.ts` (new): `Embedder` (pick, embedAsset, save), FFmpeg JPEG frame cut (`frameArgs`), in-memory vocabulary vectors per model key; vectors + tags written in one `indexGuard.commit`.
- `src/main/index/semantic.ts` (new, pure): `meanUnit`, `zeroShotTags`, `frameTimes`, `needsEmbedding`, `modelKey`.
- `src/shared/vocabulary.ts` (new): zero-shot word list and prompt.
- `src/shared/mediaIndex.ts`: `MediaAnalysis.semantic` (model, tags, failed), kept by `mergeAnalysis`, searchable via `analysisTerms`.
- `src/main/library/prepare.ts`: embedding phase after analysis; flush writes vector files before the index.
- `src/main/index.ts`: `setEmbedder(new Embedder(...))`, on only for Smart level + `aiModels` capability + not locked/decoy.
- `test/embedder.test.ts` (new, 12 tests); HANDOFF (Completed, Verification log), CHECKLIST, plan "Changes during build".

Commits: 14d4051 AI: E2b-1: embedding phase, zero-shot tags and guarded commit

Checks: `npm run typecheck` clean. `test/embedder.test.ts` 12/12; mediaIndex, vectors, index-plumbing, clipEmbed: 38 pass, 0 fail, 1 skipped (needs real model folder). Full `npm test` and build not run (not a stage-end row). One run of the new test file crashed in Node's TypeScript stripper (WebAssembly CompileError) and passed on rerun unchanged.

Agent findings: none consulted.

Deviations / open questions:
- Auto-tags live in `MediaAnalysis.semantic`, not a new Asset field (reuses transfer/reset/search rules).
- Vocabulary vectors are cached in memory only (not on disk); about 35 s of worker time per app start at the first embed (est.).
- Nothing in the UI sets the indexing level to `smart` yet, so the phase is idle in the app until the model flow or S1 sets it.
- Stale logic is only model-key equality; lock/crash hardening, orphan pruning and near-duplicate refinement are E2b-2.
- Vocabulary has about 270-300 words; the test asserts 250-340.
- A plain `node -e` probe was refused in this run; not needed afterwards.

In-app checks: none (no reachable UI behaviour; the Smart level cannot be chosen, the worker was not run in Electron's utilityProcess, no real model run).

Manual checks needed: none for this step. First real-media run (Smart level set in the settings file, real model, tags appearing in search) belongs to S1/V2.
