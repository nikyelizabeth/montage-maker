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

## Not done yet (declared)
Project persistence of bindings on animatable properties, Ctrl K commands (`commands.ts`), expression field UI, harness shots, audio-envelope wiring to `vor`/universal modulation registry.
