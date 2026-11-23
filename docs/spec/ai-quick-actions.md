# AI quick actions (SW-9) — written design

**Release:** 1.8.10  
**Companion report:** `planning/reports/AI-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** draft `520008-quick-actions`; hold `5206` / `2450a12`  
**Owner task:** AI-quick-actions (`2450a12`)

## Goal

**SW-9 quick actions**: one-click journeys (vertical + captions, stem export, thumbnail @ timecode, and siblings named at implementation) that still go through validated permissions, preview, and undoable ops. Thin wrappers — **never** a second planner.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Assistant suggest / apply | `suggestChanges` / `applyProposal` / `approveChange` / `undoChange` |
| Ops + approvals | oplayer + `createApprovals` (via AI-project-actions) |
| Commands registry | `src/shared/commands.ts` (new SW-9 ids; held) |
| Captions / export / library | existing studio surfaces invoked by ops — not reimplemented |

## Model

```
QuickActionId -> registered command (held AI category)
runQuickAction(id) -> preview plan -> user confirm -> apply via AI-project-actions
  // op source = 'assistant' (needsApproval); one edit()/applyProjectBatch; re-plan+re-mint if subset
```

| Capability | Behaviour |
|---|---|
| Vertical + captions | One command; preview; one undo |
| Stem export | One command; refuses when policy/cloud/protected blocks |
| Thumbnail @ timecode | One command; derived asset flagged; originals kept |
| Policy | Reuses routing + `allowsProtected`; **no** parallel cloud channel or planner |

## Binding security (senior-engineer amend)

- Reuses AI-project-actions / assistant — **no parallel mutation path**; never tag one-click apply as bare `user` to skip approvals.
- Opt-in network only via `CloudClient`; protected refuse; decoy rides existing deny paths (no new IPC).
- Commands held AI category; nothing new in `exposed-commands.json`.
- No explanation-paragraph walls in UI (help behind `?` / help pages).

## Persistence

No new project format required beyond what AI-project-actions / existing export recipes already use. Additive optional last-used prefs only if needed.

## Modules

| Module | Verdict |
|---|---|
| Assistant / command-palette entry points | **new** thin UI as needed |
| `commands.ts` SW-9 ids | **register** (held) |
| Ops / assistant apply | **reuse** |

## Explicit non-goals

- Morph / songwriting / continuity dedicated panels.
- Bypassing validation or inventing a second planner.
- Claiming dubbing / AE enhance as quick actions.
