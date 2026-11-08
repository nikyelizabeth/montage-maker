Task: AI-SUG-reliability · Result: done

Changes:
- `src/shared/assistant/suggest.ts`: new `opCallSchemas()`; the reply schema's op items are now `anyOf` one closed alternative per operation (op = const name, args = that op's schema from the registry), so the llama-server grammar only yields known ops with in-range args. Parse/plan/repair loop unchanged.
- `src/main/ai/assistant.ts`: Suggest/Edit prompt gets scene-edit guidance and 3 examples. Digest untouched.
- `test/assistantGrammar.test.ts` (new): schema per op, fuzz, prompt checks.
- `planning/app/checks/ai-sug-*.js`: in-app check scripts.

Commits: 7183f6b AI: Suggest/Edit reliable with the local model (grammar-constrained ops)

Checks: typecheck clean; full `npm test` 1168 tests, 1167 pass, 0 fail; `npm run build` OK.

Deviations / open questions:
- V3 data folder was locked, so I used `-Fresh` and re-downloaded runtime + Qwen3-4B in-app.
- Replies are near-identical across tries (low temperature): 10/10 shows reliability for these three requests on this project only.
- Scene ops need an inserted scene; media scenes untested.
- Edit's main-side confirm is the click on the exact batch (no native dialog).

In-app checks (real Qwen3-4B, CPU):
- "Make scene 1 longer." 10/10 — ai-sug-longer-10.png — PASS
- "Add a title 'Hello' at the start." 10/10 — ai-sug-title-10.png — PASS
- "Remove the last scene." 10/10 — ai-sug-remove-10.png — PASS
- Apply = one undo step, Undo restores — ai-sug-apply-undo.png — PASS
- Edit: safe auto-applies; destructive waits for click; Undo restores — ai-sug-edit.png — PASS

Manual checks needed: none required; optionally try varied wording and a media scene.
