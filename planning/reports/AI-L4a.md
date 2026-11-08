Task: AI-L4a · Result: done

Changes:
- `src/shared/assistant/suggest.ts` (new): closed validation codes, `findingsOf`/`sanitizeFindings`/`repairMessage` (codes + registry op names only), `parseSuggestReply` (exact keys, batch via `parseBatch`, label cleaned), `SUGGEST_REPLY_SCHEMA`, `runSuggestLoop` (ask → dry run → repair, max 2), `mayAutoApply` (Edit only; valid, safe, ≤10 ops, no remove/merge op), typed tool list.
- `src/main/ai/assistant.ts`: `suggest`, `repair`, `finish`, `systemPrompt(mode)`; `ask` moved onto a shared `complete()`.
- `src/main/index.ts`, `src/preload/index.ts`, `src/shared/ai.ts`, `src/main/decoy.ts`: channels `assistant:suggest|repair|finish` (decoy neutral; mode read from profile settings in main).
- `src/renderer/src/store/ops.ts`: `previewOps` (dry run without audit). `store/assistant.ts`: `suggestChanges`, `applyProposal` (main-minted token → one undo step, audited).
- `test/assistantSuggest.test.ts` (new, 10 tests: fake local server, full loop, repair codes only, give-up after 2, fuzz); `test/decoy.test.ts` (new channels; cap 20 → 24).
- Docs: HANDOFF (Completed, Verification log, next step), CHECKLIST, plan "Changes during build".

Commits: b6c6e4c AI: L4a: Suggest/Edit logic

Checks: `npm run typecheck` clean. `assistantSuggest` 10/10, `assistant` 11/11, `decoy` 2/2 pass. Full `npm test` and build not run (not a stage end).

Agent findings: none consulted.

Deviations / open questions:
- Repair loop runs in the renderer (it owns project and Library for the dry run); main enforces the 2-repair cap and re-sanitises findings.
- `library.moveAssets` already had count-based risk; no def change.
- Decoy channel cap raised to 24 for the three new channels.
- There is no settings switch for `ai.mode` yet, so Suggest/Edit are only reachable with a hand-edited setting until L4b.

In-app checks: none (no UI in this task).

Manual checks needed: none now. Real-model validity of batches (grammar with free `args`, 8192-token context with the typed tool list) is unverified and waits for the L1b model download.
