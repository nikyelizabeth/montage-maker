# Task

Status: queued
Model: sonnet
Agents: claude
Id: EXPR-interpreter
Release: 1.8.4b
Lane: A
Size: medium
Depends: 3D-scene-model
Owns: src/shared/expr/ (new: tokenizer, parser, evaluator, builtins, budgets), test/expr*.test.ts, test/fuzz/ expression corpus (generated)
Must-not-touch: stable checkout/data, anything that evaluates strings with eval/Function/vm (forbidden), renderer UI
Tests: typecheck; `test/expr.test.ts` (arithmetic/precedence, vector ops, `time`/`value`/`index` inputs, wiggle determinism with seed, loop modes, clamp/lerp/ease, linking by property path, error messages with line/column), `test/exprSafe.test.ts` (no access to globals/prototype/constructor chains, no file/network/process, step budget, recursion depth, string/array size limits, wall-time budget; fuzz corpus never crashes or hangs)
Output: commit sha
Patent: none known; expression languages are generic

## Goal
Small safe interpreter, own code (no dependency; if one is later proposed it must be MIT/BSD/Apache/ISC and recorded in docs/DEPENDENCIES.md; anything needing a paid/restricted licence goes to DEFERRED-FEATURES, not built). Language: numbers, booleans, vectors, simple strings for property paths only, arithmetic/comparison/ternary, `if`, user functions limited, built-ins (sin/cos/abs/min/max/clamp/lerp/ease/wiggle/loop/random seeded/length/dot/cross/normalize/degrees/radians, `time`, `fps`, `value`, `thisProperty`, `thisLayer`, `comp`). Pure function of (project state at t, seed) so preview and export agree. No state between frames except explicit `value`/keyframe inputs. No host objects exposed except read-only property accessors through a whitelist.

## Numbered checkpoints
1. Parser + evaluator. Done when the language tests pass with exact numeric results.
2. Safety. Done when the hostile-input suite and budgets pass (counts quoted) and the evaluator provably never touches globals (test enumerates the accessible names).
3. Determinism. Done when two runs and two machines' worth of fixed seeds give identical outputs (test).

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: EXPR-interpreter ... (Claude)"; update STATE before commit/stop.
