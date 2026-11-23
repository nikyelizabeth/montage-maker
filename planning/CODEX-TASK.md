## STATE (updated 2026-11-23 by Claude)
Last commit: (this commit) EXPRb cp1+2+4: exprBindings persisted + withExpressions shared by preview/export
Done: cp1 (persist + shared eval), cp2 (audio(n) from modulators), cp4 (sealed with project; validator) — test/expressionsWiring.test.ts 5 pass, typecheck clean
Next action: cp3 UI field + commands expr.enable/disable/edit in commands.ts (held), then qaUi/shortcut/automation/uiSecurity tests, harness shot, cp5 inventory + UIREVIEW-EXPR queue file
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Id: EXPRb
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude,cursor
Size: medium
Overlap-ok: yes
Depends: EXPR
Owns: src/renderer/src/components/expressions/ (expr UI only); src/shared/commands.ts (expr commands); src/shared/expressions/ (wiring only); test/expressions*.test.ts; planning/app/shots/expr-*; docs/MAP.md if regenerated; planning/reports/EXPRb.md
Must-not-touch: 3D-UI / NODE-comp renderer trees; docs/help (lane B); docs/automation/exposed-commands.json; eval/Function; stable checkout/data; runner scripts; AE-compatible dialect claims
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/expressions*.test.ts; node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts; harness check for the field

# Goal
Finish EXPR: the core (`src/shared/expressions/`, interpreter + bindings + 7 tests) is committed. Add persistence of `ExprBinding[]` on animatable properties, the UI field, commands, audio-envelope wiring.

# Checkpoints
1. Persist bindings in the project (additive field, sealed with the project, no migration of existing data); evaluate through `evalBinding` where the property is sampled for preview AND export (same function). Done when a jsdom/unit test shows preview value == export value for a fixture.
2. Wire `ctx.audio` to the universal modulation registry (read-only, RT audio never waits). Done when a fixture drives a property from an envelope.
3. UI: expression field + enable toggle using shared components, "?" popover for help (no paragraphs in the panel), error text inline; never say "After Effects". Commands (`expr.enable`, `expr.disable`, `expr.edit`) in commands.ts, held/not in exposed-commands.json, one undo step each. Done when qaUi/shortcut/automation/uiSecurity tests pass and a harness shot is read.
4. Protected: expression text sealed with the project; decoy shows none. Done when a test asserts it.
5. Add to planning/reports/UI-FEATURE-INVENTORY.md; then queue UIREVIEW-EXPR.

# Manager decisions
- Own dialect only; scalar expressions only for now; unknown names denied, errors fall back to the base value.
