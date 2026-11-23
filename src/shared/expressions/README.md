# expressions — sandboxed property expressions (core)

Pure TypeScript (no Electron/React/DOM). Our own small dialect; it is **not** After Effects compatible and must never be advertised as such.

## Public interface (`index.ts`)
- `parse(src)` -> AST; `evaluate(ast, ctx)` -> finite number (NaN/Infinity become 0). Throws `ExprError` (`syntax|budget|denied|unknown|arity`).
- Language: numbers, `+ - * / %`, comparisons, `&& || !`, `a ? b : c`, variables `time frame fps value pi`, functions `sin cos abs sqrt floor ceil round min max pow mod clamp lerp smoothstep noise wiggle audio`.
- `wiggle(freq, amp)` / `noise(n)` are seeded integer-hash noise: same result on every machine for the same binding id.
- `audio(slot)` reads a 0..1 envelope through the caller's `ctx.audio` (universal modulation source); no reader = 0.
- `ExprBinding`, `evalBinding`, `putBinding`, `setBindingEnabled`, `removeBinding`, `checkSource`. A broken or disabled binding yields the un-expressed value plus an error string; render never throws.

## Sandbox
Tree-walking evaluator over a whitelist. No `eval`/`Function`, no property access, no globals, no file/network/process API. Budgets: 1000 chars, depth 32, 400 nodes, 2000 steps. `process`, `require`, `constructor`, `__proto__` etc. are explicitly `denied`.

## Security
No state is written anywhere. Callers persist bindings only inside the project (sealed with it); nothing here touches disk or the shared cache. Decoy/locked profiles: this package creates nothing.

## Wiring (EXPRb cp1/2/4)
- `bindingsModel.ts`: stored shape + `exprBindingsProblem` (light imports; used by `music/model.ts`). Target = `<layerId>.<picture setting>`.
- Persisted as the additive `exprBindings` list on the music section via the `setExprBindings` command (one undo step; empty list removes the key). Sealed with the project like `visualModulation`; no migration, nothing written elsewhere.
- `wiring.ts` `withExpressions(prepared, section, fps, sync)`: wraps the prepared picture modulation. `pictureModulation` (the one entry of Preview AND export) calls it, so both read the same value per frame: base (modulated or neutral) -> `evalBinding` -> clamp to the setting's range. Errors go to `report.bindings["expr:<id>"]`.
- `audio(n)` = n-th non-follower modulator envelope (0..1), a pure function of project data + frame; never touches the audio thread.

## Not done yet (declared)
Ctrl K commands (`commands.ts`), expression field UI, harness shot, UI-FEATURE-INVENTORY row, UIREVIEW-EXPR.
