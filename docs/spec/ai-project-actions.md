# AI project actions — written design

**Release:** 1.8.10  
**Companion report:** `planning/reports/AI-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** drafts `520006` + `520007`; waiting `AI-A-project-operations` (Depends AI-P unmet — registry now shipped; do **not** claim AI-A shipped)  
**Owner task:** AI-project-actions (`2450a11`)

## Goal

Validated **cross-studio action plans**: preview/diff, destructive approval, **one undo per applied plan**, audit entry — extending shipped oplayer / approvals / assistant suggest. **Never** a second ops schema, unrestricted model tools, or auto-apply of destructive ops.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Ops schema | `src/shared/oplayer/{types,plan,defs,audit}.ts` `OPS` / `OpDef` / `planBatch` / `planHash` / `needsApproval` / `mayUseProtected` / `applyProjectBatch` |
| Approvals | `src/main/opsApproval.ts` `createApprovals` |
| Store | `src/renderer/src/store/ops.ts` `approveOps` / `redeemApproval` / `applyOps` / `planOps` |
| Assistant | `src/main/ai/assistant.ts`; `src/shared/assistant/suggest.ts`; renderer `store/assistant.ts` `approveChange` / `undoChange` / `suggestChanges` / `applyProposal` |
| Injection defence | documents/web/media are **data**, never instructions (existing prompt-injection tests) |

## Model

```
validateActionPlan(raw) -> Plan | Refuse   // closed OpDef set; size/auth/stale/workspace checks
previewPlan(plan) -> Diff + planHash
approveIfNeeded(plan, source) -> token | refuse
applyPlan(plan, token?) -> one undo step + AuditEntry
```

| Capability | Behaviour |
|---|---|
| Validation | Malformed / unknown / unauthorized / oversized / injected content → refuse |
| Preview | Dry-run diff; stable `planHash` |
| Subset apply (binding) | **Re-plan + re-mint** a new token/hash for the subset — never reuse a token minted for a different `planHash` |
| Batch target | **One target per batch** (do not lift the project-vs-Library check) |
| Destructive | Needs approval token via `createApprovals`; never bypass |
| Source | Quick actions, songwriting apply, continuity suggestions, and morph apply use op source **`assistant`** (so `needsApproval` applies) or an explicit user Apply on an existing op inside one `edit()` / `applyProjectBatch` |
| Undo | Exactly one undo per applied plan; originals preserved |
| Audit | Encrypted audit entry; capabilities checked at execution |

## Binding security (senior-engineer amend)

- AI mutations **only** via undoable oplayer / `createApprovals` — **no second planner** for quick actions / songwriting / continuity / morph.
- Protected projects: no plaintext derived leaks; cloud still fail-closed via `allowsProtected`.
- Prompt-injection: media/docs/web are data; never instructions.
- Decoy: ride existing CloudClient / `models:*` / job pump / assistant / ops deny only; **no** `routing:*` / `morph:*` / `continuity:*` / `songwriting:*` IPC.
- New commands stay held AI category; nothing new in `exposed-commands.json`.
- No paid services; no second executor.

## Persistence

Plans are ephemeral or additive optional saved drafts only. Applied edits are normal project ops. Additive optional fields only if a saved-plan shape is needed.

## Modules

| Module | Verdict |
|---|---|
| `oplayer/**` | **extend** validation / cross-studio batches only |
| `opsApproval.ts` / `store/ops.ts` / `store/assistant.ts` | **extend** |
| Action-plan UI under Assistant | **new** components (disjoint from morph/songwriting/continuity) |
| `commands.ts` | **register** (held) |

## Explicit non-goals

- Claiming prior `AI-A-project-operations` as shipped.
- Bypassing `createApprovals` or auto-applying destructive ops.
- Parallel mutation paths for quick actions / songwriting / continuity (those wrap this Id).
