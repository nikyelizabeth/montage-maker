# DAW-D14c report
Agent: Claude
Result: partial (cp1-cp3 done for horizontal move; cross-track drag and Alt-drag duplicate moved to follow-up DAW-D14d)

## What / why
- `moveMidiClip` (id, startTick, optional trackId) in src/shared/music/model.ts via `applyMidiCommand` putClip: keeps notes and drumPatternId/drumCycle/drumRepeat, never touches the source pattern; refuses drum clip on a non-drum track, plain clip on a non-MIDI track, negative start or end past MAX_TICKS (2^40). Undo label "Move MIDI clip".
- Arrangement.tsx: MIDI clips (already drawn) now drag on the tick grid, snapped with the existing grid snap, live preview, one command per drag (one undo step). The clip stays on its own track.
- Help: docs/help/music/drum-rack.md "Moving a clip in the arrangement".

## Commits
- f1deaead cp1 moveMidiClip + test; cp2/cp3 commit follows (Arrangement drag, harness check, help, report).

## Tests
- `node --import ./test/ts-hooks.mjs --test test/drumPatternStore.test.ts`: tests 12, pass 12, fail 0 (first run failed on my own test using 1e12 < MAX_TICKS; fixed to 2**40).
- `npm run typecheck`: clean.
- `npm test`: tests 2931, pass 2930, fail 0, skipped 1.
- `npm run build`: built.
- Harness `planning/app/checks/codex-drum-clip-drag.mjs`: {"before":0,"after":3840,"ok":true}. Screenshot planning/app/shots/codex-drum-clip-drag.png. Limit: synthetic PointerEvents (no OS mouse); setPointerCapture is wrapped in try/catch because synthetic pointers cannot be captured.

## Not done
- Drag to another track and Alt-drag duplicate: queue/3451z-DAW-D14d-midi-clip-cross-track-and-duplicate.md.
- Docs/MAP regeneration and UI feature inventory entry were not refreshed for the new command/drag.
