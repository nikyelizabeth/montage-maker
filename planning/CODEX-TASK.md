## STATE (updated 2026-11-23 by claude)
Last commit: see git log (EXPR core)
Done: CP1 licence plan (own code only), CP2 core interpreter + bindings + 7 tests
Next action: EXPRb in planning/queue (persistence, UI field, commands, audio wiring)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: EXPR
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude,cursor
Size: large
Overlap-ok: yes
Depends: 3D-scene-render
Owns: src/shared/expressions/ (new: sandbox interpreter, AST, budgets, seeded wiggle, bindings to animatable props + universal modulation audio-envelope, README); src/renderer/src/components/expressions/ (expr UI only); src/shared/commands.ts (expr commands); test/expressions*.test.ts; planning/app/shots/expr-* via harness; docs/DEPENDENCIES.md if any permissive dep; docs/MAP.md if regenerated; planning/reports/EXPR.md
Must-not-touch: 3D-UI / NODE-comp renderer trees; docs/help (lane B); docs/automation/exposed-commands.json; eval/Function of arbitrary project JS outside sandbox; file/network/process APIs in interpreter; stable checkout/data; runner scripts; AE-compatible dialect claims
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/expressions*.test.ts; fixtures: sandbox deny file/network/process, budget exceeded, deterministic wiggle seed, binding round-trip, fuzz malformed source; harness for UI; full suite before final if CSS/tokens
Patent: none known â€” AE dialect clone stays deferred

# Goal
Ship **sandboxed expressions**: own safe interpreter (no `eval`/`Function` outside sandbox), property bindings including audio-envelope via universal modulation, and UI. Fold old 4998v/w/x. Licence: own code or MIT/BSD/Apache/ISC only.

# Acceptance
- Interpreter has step/depth/time budgets; no file/network/process/global escape; deterministic seeded `wiggle`.
- Bindings attach to animatable properties; undoable enable/disable; errors surface in UI without crashing render.
- UI: expression field + enable; â€œ?â€ for help; never advertise AE-compatible dialect.
- Protected: expression temps sealed; decoy denied.
- DEPENDENCIES.md if any dep; paid/restricted â†’ DEFERRED row, not built.

# Done when
Sandbox tests quote real denials; UI harness evidence; ready for UIREVIEW-EXPR.

# Checkpoints
1. Confirm Owns disjoint; licence plan. Done when written.
2. Implement interpreter + bindings + UI. Done when fixtures pass.
3. Typecheck + tests + harness; commit.

# Manager rules (1.8.4b 3D + node + expressions)
- Additive only; protected plaintext forbidden; expressions sandboxed; no GPL/AGPL; no network without opt-in.
- RT audio never waits; nothing in exposed-commands.json; decoy unchanged.
- PREP asks manager for runner version; R Depends PREP + R-release-1.8.4.

# Manager decisions
- Merge 4998v/w/x; own dialect only; AE clone needs attorney (90-DEFERRED).

## Manager notes
- 3D-scene-render-b left CP4 (GPU) gated; build on the CPU/software path and keep GPU-only parts behind the same gate. Shared ui components; run test/ui/qaUi.test.ts before finishing.
