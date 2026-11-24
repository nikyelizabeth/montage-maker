# MX-tempo-ramps

Agent: claude
Result: done

## What
Tempo ramp editor + follow proof on the existing `TempoEvent.ramp` / `TempoMap` math (no second integrator).

- Gap audit: ramp math, validation (last event cannot ramp) and `graphTempoMap` stepping already shipped. Missing: the `setTempo` command could not set/clear `ramp` (and silently dropped it on any bpm edit), and there was no editor.
- `src/shared/music/model.ts`: `setTempo` gains optional `ramp` (true = ramp to next, false = clear, omitted = keep the event's flag). Non-boolean refused; last-event ramp refused by TempoMap validation. One undo step, `MUSIC_VERSION` stays 1.
- `src/shared/music/tempoRamps.ts` (new, pure): `rampSpans`, `canRamp`, `rampFollowStepTicks` (the documented tolerance = `graphTempoMap` step: 1/16 note, coarser only past `MAX_GRAPH_TEMPO_SEGS`).
- `src/renderer/.../music/TempoRampPanel.tsx` (new) in the Song inspector: per tempo event bar, BPM field, "Ramp to next" switch (disabled on last event), Remove (existing `replaceTempoMap`), "Add tempo change" at playhead (snapped to a beat). Shared ui components only; no explanation paragraphs.
- `test/tempo-ramps.test.ts` (5 tests). Anchor stability is covered by existing `tempoAnchorRetime` / `timebaseAnchoring` tests (still green).
- `docs/MAP.md` regenerated.

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/tempo-ramps.test.ts test/musicModel.test.ts test/graphTempo.test.ts test/timebase.test.ts test/tempoAnchorRetime.test.ts`: tests 164, pass 164, fail 0.
- Tolerance: `tempo-ramps tolerance: 17 segments, worst step-edge error 0 sample(s)` (assertion <= 1 sample at every step edge).
- Full `npm test`/build not run (not the last commit of a stage). Harness paused: no app screenshots; UI judged from code and tests.

## Notes
- No exposed-commands change; flagged behind `musicStudio` (Song inspector is Music-only).
- Inspector still has the original single "Tempo (bpm)" field for event 0; the new panel repeats event 0's BPM. Deferred: fold them into one control in a UI polish pass.
- Help page for tempo ramps belongs to MX-help-tutorials (lane B).
