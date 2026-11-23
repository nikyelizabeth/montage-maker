# Sandboxed expressions — written design

**Release:** 1.8.4b  
**Companion report:** `planning/reports/3D-contract.md`  
**Status:** design accepted with senior-engineer changes (2026-11-22)  
**Folded:** proposed 4998v / 4998w / 4998x (interpreter + bindings + UI)  
**Dialect:** Mirage-owned safe subset — **not** After Effects–compatible (attorney before any AE clone; 90-DEFERRED)  
**Review:** approve-with-changes — see `planning/reports/3D-contract.md`

## Intent

Let creators drive **animatable properties** with short expressions evaluated in a **sandbox**: no `eval` / `Function` of arbitrary project JS outside the interpreter, no file / network / process / global escape. Bindings include audio-envelope via **universal modulation** when present. Own code or MIT/BSD/Apache/ISC only.

## What already ships (reuse)

| Piece | Paths | Role |
|---|---|---|
| Keyframe channels | `kfVisual.ts`, keyframe model | Expressions attach to the same props |
| FFmpeg expression helpers | `kfExpr.ts`, `txmath.ts` | Export may lower simple binds; not a JS sandbox |
| Universal modulation | visual modulation / R12b-EP2 paths | Audio-envelope bind target |
| History / commands | history, `commands.ts` | Enable/disable = undoable; `expr.*` commands |
| Feature stamp | `migrate.ts` | Additive fields + requires when used |

**Missing:** no `src/shared/expressions/` product interpreter; no expression UI package (activation grep). Existing “expressions” in code are FFmpeg/GLSL string forms — **decoy names**, not this feature.

## Architecture (binding)

```
  Expression source (project field on a property)
           │
           ▼
  Parse → AST (own grammar)
           │
           ▼
  Sandbox interpreter (step / depth / time budgets)
           │
           ├── deny: file, network, process, require, import, Function, eval, globalThis escape
           └── allow: pure math, property refs, time, seeded wiggle
           │
           ▼
  Binding writes animatable channel value for frame t
           │
           ▼
  Existing preview / export consume channels (no second animation store)
```

| Decision | Choice | Reason |
|---|---|---|
| Engine | Own sandbox interpreter | No `eval`/`Function` of project text as JS |
| Licence | Own or MIT/BSD/Apache/ISC | Paid/restricted → DEFERRED, not built |
| AE dialect | **Deferred** | Legal/parity; never advertise AE-compatible |
| Wiggle | Deterministic seeded | Replay/export stable |
| Budgets | Step / depth / wall time | Fail closed with UI error; no crash |
| Storage | Additive property fields | No second keyframe store |
| RT audio | Never wait on interpreter | Offline / preview budgets only |
| Network | Forbidden in sandbox | No model/download from expressions |

## Interpreter (`src/shared/expressions/`)

| Rule | Detail |
|---|---|
| Parse | Own AST; fuzz malformed source in tests |
| Exec | Interpreter walks AST; **never** `new Function(userSource)` / `eval(userSource)` |
| **Must-not** | Reuse `txmath.compile` / any `new Function` of **project** text (`compile()` is for app-built transition strings only) |
| Scope | Null-prototype object; closed set of numeric channel ids via typed setter (no path writes, no `__proto__`) |
| Deny list (tests must quote denials) | `fs`, `net`, `child_process`, `fetch`, `XMLHttpRequest`, `require`, `import()`, `process`, `globalThis` mutation, prototype pollution |
| Budgets | Max steps, max AST depth, max eval time per frame; exceed → error + UI |
| Error policy | **Must pick in EXPR and test:** last-good value, otherwise zero, with visible error |
| `wiggle` | Seed = project id + property id + time |
| Requires | Stamp `expressions` when any expression is stored |
| Pure | No Electron/React in `src/shared/expressions` |

## Bindings

- Attach to animatable properties (2D transform, opacity, 3D channels when present, modulation envelope).
- Enable / disable undoable.
- Errors surface in UI without crashing the render loop (last-good or zero per README policy — pick one in EXPR and test it).
- Audio-envelope: through universal modulation contract; video-only projects still never start the audio service (envelope absent → documented behaviour).

## UI (`src/renderer/src/components/expressions/`)

- Expression field + enable; “?” for help; never claim AE compatibility.
- Themes, taskbar-safe, menu row; Ctrl K for `expr.*`.
- Protected / decoy: temps sealed; decoy denied.

## Owns boundary

| This task (EXPR) | Not this task |
|---|---|
| `src/shared/expressions/**` | `nodecomp/**`, `scene3d/**` UI |
| `src/renderer/src/components/expressions/**` | docs/help |
| expr commands in `commands.ts` | Import/export parsers |
| `test/expressions*.test.ts` | AE dialect research |

**Activation sequencing:** EXPR **Depends** `3D-scene-render` **and** `NODE-comp` so command-registry edits stay serial after node commands.

## Patent / legal

- `planning/legal/PATENT-CHECKLIST.md`: no 3D/expression-specific row; §C notes node colour graph as low-risk generic. Record for REVIEW; private builds OK.
- AE-compatible dialect / wiggle preset clone → attorney + owner (90-DEFERRED).

## Out of scope

AE expression engine clone, paid expression SDKs, network-capable scripts, running expressions on the real-time audio thread.

## Senior-engineer (accepted into this spec)

- No `txmath.compile` / `Function` of project text; AST walk only; closed bindings; null-prototype scope.
- Stamp `expressions` in requires when stored.
- Full review: `planning/reports/3D-contract.md`.
