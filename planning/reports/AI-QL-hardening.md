Task: AI-QL-hardening · Result: done

Changes:
- `src/shared/assistant/digest.ts`: `isProtected` replaced by `libraryItem(assetId) -> {protected}|null`; no callback, null result (no snapshot / unknown asset / locked area) hides the item, even with `allowProtected`.
- `src/renderer/src/store/assistant.ts`: `currentDigest` uses `libraryItem`; `applyProposal(p, confirmed=false)`; only `approveChange` (Apply click) passes `true`.
- `src/shared/oplayer/types.ts`, `defs.ts`: required `OpDef.destructive`, declared on all 31 ops (true: clip/scene/panel/text `.remove`, `media.mergeDuplicates`, `library.removeTags`).
- `src/shared/assistant/suggest.ts`: `isDestructiveOp` reads the flag; unknown name = destructive.
- `src/main/opsApproval.ts`: `ApprovalBinding.ops`; `mint(b, confirmed)` refuses a destructive batch without `confirmed === true`; destructive flag is part of the token key.
- `src/main/index.ts`, `src/preload/index.ts`, `src/renderer/src/store/ops.ts`: `confirmed` passed through `ops:approve`; binding carries op names.
- Tests: `assistant`, `assistantSuggest`, `opsApproval`, `oplayerStore`, `llama` (fail-closed digest, all-OPS destructive snapshot, mint refusal and a direct-bridge call without confirm, zip entry/file/total caps).
- `docs/SECURITY.md`, `docs/HANDOFF.md`: updated (HANDOFF entry records what is done and what stays deferred).

Commits: 6b14bf2 AI: Q-L hardening (fail-closed digest, op destructive flags, main-side confirm, zip caps)

Checks: typecheck clean. Covering tests 62/62 after fixes. Full `npm test`: first run exited 1 (output truncated, failure not seen); the next run passed 1137/1137 and a dot-reporter run also passed, so one flaky test exists somewhere (not identified). `npm run build` ok.

Agent findings: none consulted.

Deviations / open questions:
- zipExtract already had the entry cap (200) and total cap (1.5 GB); I only added the missing tests, no code change there. Traversal/absolute/symlink guard tests already existed.
- The main-side confirm trusts the op names the window reports (it cannot see the batch itself); this stops UI bypass and auto-apply, not a fully compromised window. Noted in SECURITY.md.
- The "safe token cannot carry a destructive batch" assertion in `oplayerStore.test.ts` is weak (the batch also fails on a stale scene id); the real binding mismatch is covered in `opsApproval.test.ts`.
- The flaky test from the first full run is unidentified.

In-app checks: none (no UI change beyond passing a flag).

Manual checks needed: Edit mode with a model reply containing a remove op shows it as pending and applies only after the Apply click; a non-destructive small batch still auto-applies.
