# AI morph cut (SF-10) — written design

**Release:** 1.8.10  
**Companion report:** `planning/reports/AI-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** draft `520021-morph-cut`; hold `5216` / `2450a15`  
**Owner task:** AI-morph-cut (`2450a15`)

## Goal

**Morph cut**: previewed local morph between clips with a **working dissolve fallback**. Does **not** require the full AE-7 frame-interpolation stack. If a flow/model path is not proprietary-safe, ship dissolve + honest “AI morph unavailable” UI and a DEFERRED row for flow.

## Already ships (reuse)

| Piece | Paths / symbols |
|---|---|
| Dissolve / transitions | existing `clip.addTransition` (and related transition ops) — **required fallback** |
| Speed / retime policy | `src/shared/montage/speed.ts` — comment documents **no optical flow** (deferred) unless this Id lands a tested, licence-clean path |
| Panel layout morph | `panelMotion.morphLayout` — **not** SF-10; leave alone |
| Model manager | optional local flow/model only via hash-pinned permissive licence |
| Derived flags | generated / AI-enhanced labels on derived frames |

## Model

```
previewMorphCut(a, b, opts) -> PreviewFrames | DissolveFallback
applyMorphCut(...) -> undoable transition/ops; originals preserved
export uses same path as preview (parity) when generated frames used
```

| Capability | Behaviour |
|---|---|
| Preview | User sees morph or clear unavailable + dissolve offer |
| Apply | Undoable; originals kept; derived frames flagged |
| Fallback | Dissolve **always** works; never pretend morph succeeded |
| Parity | Preview and export share path when frames generated |
| Flow/model | Optional; unclean licence → DEFERRED; `speed.ts` policy unchanged until tested clean path |

## Binding security (senior-engineer amend)

- Routing: morph-cut task id is **`localOnly: true`**.
- Apply via AI-project-actions / transition ops with source **`assistant`** (or explicit user Apply); undoable; originals kept.
- Protected media (PHASE-D hazards 8–9): intermediates only under **`privateJobDir`**; strict mode keeps refusing `stagingTemp`; **no shared cache**; preview and export share that path; derived frames flagged.
- Unclean flow → `DissolveFallback` + DEFERRED row; never report dissolve as morph; `speed.ts` optical-flow deferral unchanged until a tested permissive path exists.
- No GPL/AGPL weights/runtimes; opt-in download only; no purchases. Negative test: no optical-flow import without permissive licence row.
- No `morph:*` IPC; decoy rides existing deny; commands held AI category; nothing new in `exposed-commands.json`.
- Patent: skim PATENT-CHECKLIST AI/morph notes in product report (not legal advice).

## Persistence

Additive optional morph-cut settings on transitions only. No destructive migration. Do not silently change `speed.ts` optical-flow deferral without tests.

## Modules

| Module | Verdict |
|---|---|
| Transition / `clip.addTransition` | **reuse** (fallback) |
| `src/shared/montage/**` morph-cut helpers | **new** |
| `MorphCut*` UI | **new** (disjoint from songwriting/continuity) |
| Optional ModelManager path | **reuse** if licence-clean |
| Optical-flow / unclean models | **DEFERRED-FEATURES** |
| AE-7 FI mega stack | **not** a Depends — deferred to 1.8.10b |

## Explicit non-goals

- Claiming optical flow shipped when only dissolve works.
- Depending on AE-7..12 enhance mega pack for this map row.
- Changing retime policy silently without tests.
- Dubbing / voice morph (SF-17 deferred).
