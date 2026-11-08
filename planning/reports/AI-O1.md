Task: AI-O1 · Result: done

Changes:
- `src/main/opsApproval.ts` (new): `createApprovals`. Tokens minted only for `assistant`/`index`, bound to plan hash + resolved id set + Library generation + protected flag, single use (any redeem attempt spends it), 5 min TTL, 32 outstanding, `clear()`.
- `src/main/index.ts`: `ops:policy|approve|redeem` handlers; `aiAllowsProtected()` (profile `ai.allowProtected`, not locked, not decoy); `clear()` on lock/decoy and sign-out.
- `src/preload/index.ts`: `ops.policy/approve/redeem`.
- `src/shared/oplayer/{types,plan,defs,audit}.ts`: `OpSource` + `'index'`; `needsApproval` for assistant+index; `mayUseProtected(source, aiAllowsProtected)`; `OpsContext.folderProtected/collection`; `OpDef.undoCreated`; new ops `library.createFolder/createCollection/addToCollection`; moveAssets risk = review above 10 distinct items; protected target folders refused.
- `src/renderer/src/store/ops.ts`: `approveOps`, `redeemApproval`, one-shot `Proof` (replaces the renderer-only `approved === hash` check), `applyOps(raw, source, token)`, undo of created folders/collections, policy cache dropped on lock. `store/library.ts`: `libraryGeneration()`.
- Tests: new `test/opsApproval.test.ts` (7); `oplayer.test.ts` (+2), `oplayerStore.test.ts` (rewritten approval tests, +4); five tests got the two new `OpsContext` members.
- Docs: HANDOFF (Completed, Verification log, Exact next step), CHECKLIST, SECURITY.md paragraph, plan section 9 "Changes during build".

Commits: c19e142 AI: O1: main-side operation approval, library create ops, assistant protected flag

Checks: `npm run typecheck` clean. oplayer + oplayerStore + opsApproval: 27/27. Regression set (projectFile, sdrGolden, sceneGolden, media-merge, panelName, panelStructure, sceneDuplicate, storyboardOutline, timelineView, intents, ipcLock): 56/56. Full `npm test` and `npm run build` not run (O1 is not a stage-end row; V1 runs them).

Agent findings: none consulted.

Deviations / open questions:
- Move review threshold chosen: 10 distinct items (plan gave no number); noted in plan section 9.
- The proof that sync apply requires is an in-renderer object (apply cannot await main), so a compromised renderer could forge one; main decides tokens as IDX 11.1.5 specifies. Recorded in HANDOFF.
- Library undo journal stays in renderer memory; dropped on lock/decoy (tested). Sign-out/quit end the process or window. A batch cannot reference a folder created earlier in the same batch.
- Shell `sed -i` was refused in the unattended mode; I used Edit for the five test files instead.

In-app checks: none (no UI change and no consumer of the new channels yet).

Manual checks needed: none for O1. The IPC handlers run in the real app for the first time in the assistant tasks; V1 should cover them.
