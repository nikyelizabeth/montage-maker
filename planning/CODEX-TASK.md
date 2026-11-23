## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (MX-expression-maps-live cp1)
Done: cp1 (offline buildInstrumentScore applies planExpression; test/expression-maps-live.test.ts 2/2; typecheck ok)
Next action: cp2 live: feed compileExpressionSnapshot into src/main/instrumentLive.ts MidiQueue path (keyswitch once per change); unit test only, harness paused.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Id: MX-expression-maps-live
Release: 1.8.7
Lane: A
Model: opus
Agents: claude
Size: medium
Overlap-ok: yes
Depends: MX-expression-maps
Owns: instrument-host apply path (read `compileExpressionSnapshot` -> existing MidiQueue / offline score path via `planExpression`); test/expression-maps*.test.ts; planning/reports/MX-expression-maps-live.md
Must-not-touch: other MX-* UI files; docs/help; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; ARA2
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/expression-maps*.test.ts; offline playback fixture equals hand-placed keyswitch+CC events

# Goal
Apply `track.expressionMap` on the instrument-host path: offline/export through `planExpression` (never baked into clips), live through an immutable `ExpressionSnapshot` read on the callback, no alloc/lock/wait.

# Checkpoints
1. Offline: instrumentScore applies planExpression; fixture equals hand-placed events. Done when test passes.
2. Live snapshot into MidiQueue (hw.ps1 only if harness allowed). Done when native/unit test shows keyswitch once per change.

# Manager decisions
- Keyswitch once per articulation change (not per repeated note); map inline on track; ARA stays deferred.
