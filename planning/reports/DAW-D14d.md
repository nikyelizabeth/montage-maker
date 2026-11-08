# DAW-D14d report: vertical move and Alt-drag duplicate of MIDI clips

Agent: Claude
Result: done

## What
- `src/shared/music/model.ts`: new command `duplicateMidiClip` (id, newId, startTick, optional trackId). Copies the whole clip (notes, drum link fields) under the new id; refuses an existing id, a wrong track kind, an unknown clip/track and a range past MAX_TICKS. Label "Duplicate MIDI clip".
- `Arrangement.tsx`: the MIDI drag now tracks the lane under the pointer (`laneAtHeights`, same heights as the audio drag). Release runs `moveMidiClip` with `trackId` when the lane changed, or `duplicateMidiClip` (new `crypto.randomUUID()`) when Alt is held. One command = one undo step. The moving clip previews in the target lane; an Alt copy shows no ghost.
- `docs/help/music/drum-rack.md`: "Moving a clip in the arrangement" updated.
- `test/drumPatternStore.test.ts`: copy equals source except id/start/track, source and pattern unchanged, refusals, label.
- `planning/app/checks/codex-drum-clip-drag-d14d.mjs`: harness check.

## Tests
- `npm run typecheck`: clean.
- `drumPatternStore.test.ts`: 13 tests, 13 pass, 0 fail.
- Full `npm test`: tests 2932, pass 2931, fail 0 (one skipped).
- `npm run build`: ok.
- Harness (`hw.ps1 check codex-drum-clip-drag-d14d.mjs`): `ok: true`. One clip at tick 0; after Alt-drag two clips (ticks 0 and 3840); a vertical drag onto a lane without a compatible track left both clips on their lane.

## Deviations / not done
- The harness cannot show a successful track change: the UI offers only one drum track (the "Add drum track" button hides once one exists) and there is no UI to add MIDI clips to a MIDI track. The cross-track move itself is covered by the unit-level command (`moveMidiClip` with `trackId`, D14c test) and the new duplicate test uses a second drum track; the vertical drag in the harness shows the refusal path. Follow-up when a second drum track or MIDI-clip creation becomes available in the UI.
- Screenshot `codex-drum-clip-drag-d14d.png` is in the harness shots folder (not added to help).
