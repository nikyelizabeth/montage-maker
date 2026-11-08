Task: AI-D1b · Result: done

Changes:
- `src/shared/ai.ts` (new): `IndexLevel`, `AiSettings`, `normalizeIndexing` (old booleans and union), `indexingForDisk`, `normalizeAi`, `models:*` shapes.
- `src/shared/entitlements.ts`: `capabilitiesFor` (`aiModels`, `assistant`), `effectiveAi`.
- `src/shared/types.ts`, `src/main/settings.ts`: `indexing` union, `indexProtected`, `ai` block; load migrates the boolean, save keeps off/basic as booleans (older versions still read off as off).
- `src/main/models/manager.ts` (new): `ModelManager` status/download/cancel/remove with capability and decoy/locked checks.
- `src/main/profileContext.ts`: `modelsDefaultRoot` (machine folder `%APPDATA%\<data folder> Models`; isolated runs `<MONTAGE_USER_DATA>\models`).
- `src/main/index.ts`, `decoy.ts`, `windows.ts`, `src/preload/index.ts`: `models:*` IPC, neutral decoy replies, `models:progress` (editor only), downloads cancelled on lock, `indexingEnabled` used where the boolean was.
- `ModelDialog.tsx` (new) opened from `StorageDialog.tsx` ("Search model…").
- `test/ai-settings.test.ts` (new, 8 tests).
- Docs: HANDOFF (Completed + Verification log), CHECKLIST, SECURITY.md paragraph, plan "Changes during build".

Commits: 446bef2 AI: D1b: settings, entitlements and model download dialog

Checks: `npm run typecheck` clean. `test/ai-settings.test.ts` 8/8. Full `npm test` all pass (after two fixes to my own change: the first run failed `main process wires owners and the lock path` and `every channel ... has a delivery entry`). `npm run build` ok.

Agent findings: none consulted.

Deviations / open questions:
- `MODELS` is still empty (entries arrive with E1/L1), so the dialog only shows "not part of this version yet"; download/progress/cancel/low-disk paths are tested via the manager with a local server, not in the UI.
- "Owner-only" = single-user owner or admin profile; hidden and other profiles get no AI capability (noted in the plan). The level/assistant settings UI is left to I2b.

In-app checks: none (nothing to download yet; the dialog gets a real check at E1).

Manual checks needed: none required now. Optional: Storage > Library > "Search model…" shows the "not part of this version yet" message.
