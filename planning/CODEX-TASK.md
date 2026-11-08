## STATE (updated 2026-11-08 by Claude)
Last commit: see git log (DAW-D14d)
Done: cp1, cp2, cp3
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: DAW-D14d
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: small
Depends: DAW-D14c (committed)
Owns: src/renderer/src/components/music/Arrangement.tsx, src/shared/music/model.ts, test/drumPatternStore.test.ts, docs/help/music/drum-rack.md, planning/reports/DAW-D14d.md
Must-not-touch: src/main, audio service/native code, video timeline, stable data paths, watcher/release scripts

# Goal
D14c moved MIDI clips horizontally only. Add vertical move to another compatible track and Alt-drag duplicate. Grep Arrangement.tsx (onMidiDown/onMidiMove/onMidiUp), read 80-150 lines only.

## Checkpoints
1. Pure command `duplicateMidiClip` (id, newId, startTick, optional trackId): copies notes and drum link fields (drumPatternId/drumCycle/drumRepeat) with the new id; refuses an existing id, wrong track kind, range past MAX_TICKS; label "Duplicate MIDI clip". Done when a test shows the copy equals the source except id/start/track and the source pattern is unchanged.
2. Arrangement: vertical drag uses `laneAtHeights` to pick the target track (moveMidiClip with trackId); Alt-drag runs duplicateMidiClip. One undo step per drag. Done when one harness check (copy planning/app/checks/codex-drum-clip-drag.mjs) shows a changed track and a duplicate.
3. Final: typecheck, drum tests, full npm test and build once; update drum-rack.md ("Moving a clip" section); report; log line.

## Manager decisions
- Drag stays tick-based and tempo independent. A drum clip may only land on a drum track, a plain MIDI clip only on a MIDI track (already enforced by moveMidiClip).
- No source pattern mutation on move or duplicate.
