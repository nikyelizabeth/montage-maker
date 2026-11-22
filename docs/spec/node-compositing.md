# Node-based compositing view — written design

**Release:** 1.8.4b  
**Companion report:** `planning/reports/3D-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** proposed 4998r / 4998s / 4998t (model + engine + UI)  
**Depends on:** one scene / layer compositing truth from `compositing-3d.md` + existing 2D stack  
**Review:** approve-with-changes — see `planning/reports/3D-contract.md`

## Intent

Ship a **node graph as an alternative view** of the **same** compositing data — not a second compositor, not After Effects parity theatre. One evaluator; layer↔node **lossless** for the supported set; graphs that cannot show as layers open **node-only** with a clear badge.

## What already ships (reuse)

| Piece | Paths | Role |
|---|---|---|
| Flat compositor + blend/mask/key | `preview/compositor.ts`, `maskOps`, `keyOps`, `blendOps` | Layer truth today |
| Effects / looks | `filters.ts`, `filtergl.ts`, VOR looks | Node ops wrap the same ops |
| History / undo | shared history / `edit()` | Node edits = ordinary undo steps |
| Commands / menus | `commands.ts`, `menuModel.ts` | Register `nodecomp.*` once |
| Feature flags / requires | `migrate.ts` | Respect compositing availability / `compositing3d` where 3D nodes appear |

**Missing:** no `src/shared/nodecomp/`, no node view UI (activation grep).

## Architecture (binding)

```
  Project arrangement / effects / (optional 3D)
           │
           ▼
  nodecomp model  ◄──lossless──►  layer stack (supported set)
           │
           ▼
  one evaluator (+ per-node content-hash cache)
           │
           ├── CPU path
           └── GPU path when available (same outputs as layer view within tolerance)
           │
           ▼
  same frames the layer view would produce → compositor / export
```

| Decision | Choice | Reason |
|---|---|---|
| Truth | **One** persisted compositing document | Layer arrangement (+ optional node-only subgraph) is the only authority; node view is a **projection** |
| Mapping | Lossless for supported set | Round-trip tests required |
| Unmappable | Stay in node-only subgraph + badge | **Must-fix:** never stripped by layer normalize |
| Evaluator | One | Both views call it; export uses CPU result |
| Cache | Per-node content hash | Invalidate on upstream change; clear on lock |
| AE clone | **Out** | Usability + consistency, not AE fidelity |
| Process | No second compositor process | Same as 3D-contract |
| Requires | Stamp `nodecomp` when node-only data exists | Alongside `compositing3d` / `expressions` as used |
| Flag | Respect compositing / `compositing3d` | No empty fake graph claiming AE parity |

## Model (`src/shared/nodecomp/`)

| Element | Spec |
|---|---|
| Node kinds (first cut) | Source/media, look/filter, blend, transform, output; 3D-pass node when `compositing3d` used |
| Edges | Typed connections (image/alpha); refuse cycles |
| Disable | Per-node bypass (like muted effect) |
| Ids | Stable; survive layer↔node round-trip |
| Node-only badge | When graph uses nodes with no layer equivalent |
| Persistence | Additive optional project fields; explicit migrate copy; `requires` as needed |

## Engine

- Evaluate in dependency order; cache keyed by content hash of node + upstream hashes.
- Output must match layer-view within documented tolerances (CPU/GPU, preview/export).
- Protected: node caches sealed; lock clears; decoy denied.
- Real-time audio thread never waits on node eval.

## UI (`src/renderer/src/components/nodecomp/`)

- Create / connect / select / disable nodes; undoable.
- Themes + taskbar-safe; menu row intact; one left page selector only.
- Help text behind “?” only (no SPEC panels in product UI).
- Ctrl K finds `nodecomp.*` commands.
- Empty / error / protected states honest.

## Owns boundary

| This task (NODE-comp) | Not this task |
|---|---|
| `src/shared/nodecomp/**` | `src/renderer/src/components/scene3d/**` (3D-UI) |
| `src/renderer/src/components/nodecomp/**` | `src/renderer/src/components/expressions/**` (EXPR) |
| node commands in `commands.ts` / `menuModel.ts` | docs/help (3D-help-tutorials) |
| `test/nodecomp*.test.ts` | Import parsers (3D-assets-export) |

**Activation sequencing:** NODE-comp **Depends** `3D-scene-render` **and** `3D-UI` so `commands.ts` / `menuModel.ts` appends stay serial with 3D UI commands (merge safety).

## Out of scope

Full AE graph parity, second evaluator, shipping a stub UI without evaluation, OBS nodes, network fetch nodes.

## Senior-engineer (accepted into this spec)

- One persisted document; node-only subgraph not stripped by layer normalize.
- One evaluator; export = CPU; preview GPU within VOR tolerance only.
- Full review: `planning/reports/3D-contract.md`.
