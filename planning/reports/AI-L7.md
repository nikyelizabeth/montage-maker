Task: AI-L7 · Result: done (main side; no UI)

Changes:
- `src/shared/assistant/cloud.ts` (new): pure. OpenAI-compatible and Anthropic adapters, https/loopback URL check, key and config cleaning, message builder, exact outgoing text, `cloud:*` shapes.
- `src/main/ai/cloud.ts` (new): `CloudClient` (refusals, consent per request, re-check after the dialog, `redirect:'error'`, 60 s timeout, 256 KB cap), key + provider config sealed in `<userData>/cloud.bin` via `sealText`.
- `src/main/index.ts`: `cloud` instance, native consent dialog (Cancel default), channels `cloud:status/setEnabled/saveKey/removeKey/ask`, cancel on lock.
- `src/preload/index.ts`: `cloud` bridge (key is write-only).
- `test/cloud.test.ts` (new, 8 tests, fake loopback endpoint).
- Docs: CHECKLIST, HANDOFF (Completed + Verification log), SECURITY.md (Online assistant section), plan section 9.

Commits: 3fadd11 AI: L7: optional cloud assistant (main side)

Checks: `npm run typecheck` clean. `test/cloud.test.ts` 8/8 pass. Full `npm test` / `npm run build` not run (not a stage end, per task).

Agent findings: none consulted.

Deviations / open questions:
- No settings UI or "Ask online" button: the task row lists the adapter, key storage, consent, switch and log, which are done in main. The panel and settings wiring should go with V3 (or a small follow-up task).
- "Never protected text": main can't inspect the renderer's digest, so cloud is refused while `ai.allowProtected` is on. This is stricter than the plan and is noted in plan section 9.
- Consent is a native main-process message box, not a renderer dialog, so the page can't fake or pre-answer it. The dialog never truncates: the cloud digest is capped at 6000 characters so the largest request (≤ 8000 chars) always fits, a test pins that, and main refuses to send anything longer than the dialog limit. The local assistant's 12 000-character digest cap is unchanged.
- Cloud answers are plain-text Ask replies (no batches).

In-app checks: none (no UI to drive).

Manual checks needed: none until the UI exists. Then: the real dialog shows the text and Cancel sends nothing; a real provider key works; DPAPI sealing round-trips.
