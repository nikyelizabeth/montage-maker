# MX-expression-maps

Agent: Claude
Result: done (core model, command, inspector panel; live MidiQueue wiring queued, see follow-up)

## What
- `src/shared/music/expressionMaps.ts` (new, pure): `ExpressionMap`/`Articulation` model, validation with caps, `resolveExpression`, `planExpression` (keyswitch emitted once per articulation change, deterministic), `compileExpressionSnapshot` (flat typed arrays for the live path).
- `setExpressionMap` command in `model.ts` (+ family `expressionMap` in `musicModelComplexityHelpers.ts`, label "Change expression map"): one undo step, additive optional `track.expressionMap` sibling (MUSIC_VERSION stays 1), refused on non-note tracks, `null` removes; unknown fields/articulations round-trip, unreadable map kept and bypassed in the UI.
- `ExpressionMapPanel.tsx` in the Music inspector for instrument-host/MIDI tracks (shared ui components only). `musicEdits.ts`: `setTrackExpressionMap`.

## Tests (real output)
- typecheck: clean.
- `test/expression-maps.test.ts`: 5/5 pass. `test/expression-maps-ui.test.tsx`: 1/1 pass. `test/musicModel*.test.ts` + `midi-fx.test.ts`: 30/30 pass.
- UI gate set (qaUi, shortcutSnapshot, automation*, uiSecurity*): 113 pass, 0 fail.
- `docs:map` regenerated. Full suite not run (not last commit of a stage). Harness paused: no app screenshots.

## Decisions
- Map stored inline on the track (not as a separate asset + ref): simpler, still additive; revisit if maps are shared across tracks.
- Active articulation is per-map (track level). Per-note/per-clip articulation selection is not built.
- Conflict with note repeat: keyswitch fires on articulation change only, never per repeated note (documented in module header).
- No exposed-commands entries, no preload APIs, no ARA.

## Not done / follow-up
- Live path: reading `ExpressionSnapshot` in the instrument-host MidiQueue (needs native/hw.ps1, harness paused) and playback/export application of `planExpression`. Queued as `2300a14b`.
- Help page (lane B MX-help-tutorials).
- Nothing to delete (Manager: delete: none).
