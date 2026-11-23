# AI continuity assistant — written design

**Release:** 1.8.10  
**Companion report:** `planning/reports/AI-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** drafts `520026` + `520027` (PF2-1); hold `5220` / `2450a14`  
**Owner task:** AI-continuity (`2450a14`)

## Goal

**Continuity assistant**: user-named people / location / wardrobe / props / angle / screen-direction observations, reverse-angle coverage hints, sequence grouping, and **suggestions only** (never auto-rewrite the cut). No automatic biometric identity in this cut.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Library smart search / face-group | soft input only — **user-named** labels; no YuNet required |
| Ops / AI-project-actions | suggestions apply only after user confirm via validated ops |
| Project encryption | continuity notes follow project protect rules |
| Panel / sequence model | extend with additive observation fields only |

## Model

```
ContinuityObservation = { id, kind, label /* user-named */, shotIds?, notes?, ... }
suggestContinuity(obs, sequence) -> Suggestion[]   // never auto-apply
applySuggestion(s) -> AI-project-actions path
```

| Capability | Behaviour |
|---|---|
| Observations CRUD | Undoable; user-named only |
| Suggestions | Warn / propose coverage / grouping; user confirms |
| Reverse / sequence | Hints only; no silent timeline rewrite |
| Identity | **No** automatic face recognition / YuNet this cut |

## Binding security (senior-engineer amend)

- Routing: continuity task id is **`localOnly: true`**.
- Suggestions apply only via AI-project-actions (source **`assistant`**); observation CRUD is undoable project-document edits — **no sidecar file**; encrypted with the project.
- Protected projects: notes encrypted with project; never cloud-upload protected.
- Decoy: **no** `continuity:*` IPC; ride existing assistant/ops/CloudClient deny only.
- Commands held AI category; nothing new in `exposed-commands.json`.
- Help behind `?` / help pages — no in-app explanation walls.
- Additive optional project fields only.

## Persistence

Additive optional continuity observation collections. Omit empty. Unknown fields preserved. No destructive migration.

## Modules

| Module | Verdict |
|---|---|
| `src/shared/montage/**` observation model | **new** additive |
| `Continuity*` UI | **new** (disjoint from morph/songwriting) |
| Library face-group / smartSearch | **reuse** as user-named only |
| `commands.ts` | **register** (held) |
| YuNet / auto face / retouch | **defer** → 1.8.10b / 90-DEFERRED |

## Explicit non-goals

- Automatic biometric identity or cross-profile person graphs.
- Auto-rewriting the cut without confirm.
- Morph / songwriting / routing UI files.
