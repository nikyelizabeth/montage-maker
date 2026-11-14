# Task

Status: queued
Model: opus
Agents: claude-opus
Id: EXPR-bindings
Release: 1.8.4b
Lane: A
Size: medium
Depends: EXPR-interpreter; universal modulation registry (3610f, 3630) released
Owns: src/shared/expr/bind.ts (new: attach expression to an animatable property, dependency graph, cycle detection), src/shared/montage/model.ts (optional additive `expression` field only), test/exprBind*.test.ts
Must-not-touch: stable checkout/data, modulation registry internals (consume its public API), renderers
Tests: typecheck; `test/exprBind.test.ts` (expression drives any registered animatable property, link to another property, cycles refused with a reason, audio-envelope input via the universal modulation API gives the expected value for a fixture envelope, expression result clamped to the property's range/units, old projects load unchanged, unknown fields preserved)
Output: commit sha
Patent: none known

## Goal
Let any animatable property (video, text, image, 3D, audio/MIDI/lighting where the registry exposes it) be driven by an expression: evaluated by the shared property system at render time in preview and export (same evaluation function), dependency tracking and cycle detection, units/ranges enforced by the property definition, undoable edit, audio-envelope as an input through universal modulation (no direct audio-thread access: the control plane supplies pre-computed envelope samples; RT audio never waits on expressions). Evaluation failures fall back to the property's keyframed value and surface a visible error state, never a crash.

## Numbered checkpoints
1. Binding. Done when expressions attach to properties of at least video, text and 3D kinds (tests) and results respect units/ranges.
2. Links + cycles. Done when property links work and A->B->A is refused (test).
3. Modulation input. Done when an audio-envelope fixture drives a property identically in preview and export evaluation (test quoted) and no audio-thread dependency exists (grep/boundary lint quoted).
4. Failure mode. Done when an error expression keeps the last valid keyframed value and reports the error (test).

## Binding acceptance and execution
See 00-overview.md binding block.
Commit rule: commit as "1.8.4b 3D: EXPR-bindings ... (Claude)"; update STATE before commit/stop.
