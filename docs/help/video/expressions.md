# Expressions (not yet in the UI)

A **sandboxed expression** interpreter exists in the product core for later binding of numeric channels (budgets, seeded `wiggle` / `noise`, optional audio envelope hook). There is **no** expression field, inspector row, or Ctrl K command in the working UI yet. Do not expect After Effects–compatible expression syntax, a motion-tracker producer, or project-saved bindings from this help page.

## What ships today

- Core module only (`EXPR`): tokenizer, Pratt parser, tree-walking evaluator over a whitelist — no `eval` / `Function`, no property access, no globals.
- Budgets and denials keep expressions from reaching the file system, network or process APIs.
- Follow-up **EXPRb** is queued for persistence, preview/export sampling, UI field, commands and harness shots.

## What to use instead

- Animate with the existing [keyframe lane](keyframe-lane.md) and [value/speed graph](keyframe-graph.md).
- Drive picture from music with Labs [music-driven visuals](../music-video/music-driven-visuals.md) where that flag is on.
- Edit [3D layers](3d-compositing.md) and [Node view](node-compositing.md) with their own undoable controls.

## Deferred (honest)

| Item | Status |
|---|---|
| Expression UI + commands + project bindings | Not yet (EXPRb) |
| After Effects–compatible expression dialect | Deferred (90-DEFERRED / attorney) — never claimed |
| Motion-tracker producer | Deferred (90-DEFERRED / PLAN 1.8.18) — never claimed |

When a real field ships, this page will be rewritten with steps, shortcuts and harness evidence. Until then there is **no** expression-basics tutorial.

## Related

- [3D layers](3d-compositing.md)
- [Node view](node-compositing.md)
