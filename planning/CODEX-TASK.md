## STATE (updated 2026-11-08 by Claude)
Last commit: (this commit) 1.6.9 DAW: DAW-D14c cp1 moveMidiClip
Done: cp1 (moveMidiClip in model.ts, test in drumPatternStore.test.ts, 12/12 pass, typecheck clean)
Next action: cp2 draw and drag MIDI clips in Arrangement.tsx (Grep first, read 80-150 lines only), then cp3 final checks, help drum-rack.md, report, log.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: DAW-D14c
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D14b (committed)
Owns: src/renderer/src/components/music/Arrangement.tsx, src/shared/music/model.ts, src/shared/music/midi.ts, test/drumPatternStore.test.ts, planning/reports/DAW-D14c.md
Must-not-touch: src/main, audio service/native code, video timeline, stable data paths, watcher/release scripts

# Goal
D14b cp4 was not done: `moveClip`/`duplicateClip` act on audio clips (samples); drum pattern MIDI clips (`midi.clips`, ticks) are not draggable in the arrangement. Read docs/MAP.md and the music README first; Arrangement.tsx is large, Grep then read 80-150 lines only.

## Checkpoints
1. Pure command `moveMidiClip` (id, startTick, optional trackId on a drum/midi track) in model.ts using `applyMidiCommand` putClip; keeps notes and the `drumPatternId/drumCycle/drumRepeat` link; refuses overlap past MAX_TICKS or a non-drum target for a drum clip. Done when a test shows the link and notes are unchanged, the source pattern is unchanged, label "Move MIDI clip".
2. Arrangement: draw MIDI clips on their track and drag them on the tick grid (snap to step/beat), one undo step per drag, through the shared registries/tokens. Done when one harness check drags a clip and the new start is reported; record platform limits.
3. Final: typecheck, drum tests, full npm test and build once; help page drum-rack.md; report; log line.

## Manager decisions
- Drag is tick-based and tempo independent (as in D14). Duplicate (Alt-drag) copies the link fields with a new clip id.
- No source pattern mutation on move or duplicate.
