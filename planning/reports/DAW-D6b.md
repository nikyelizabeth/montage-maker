# DAW-D6b: piano roll transform panel
Agent: Claude
Result: done

## What / why
Remainder of DAW-D6: expose quantize, humanize, swing and groove in the piano roll with live preview and ONE undo.

- `src/renderer/src/components/music/NoteTransformPanel.tsx` (new): transform, grid, strength/swing %, groove template, seed, timing, velocity. Preview via pure `transformNotes`; Apply via `transformCommand` (one batch = one undo); Cancel discards. Selected notes only, all notes when none selected. Invalid values disable Apply and show the error.
- `src/renderer/src/store/musicEdits.ts`: `transformCommand` (same stale-clip/serial guard as piano edits).
- `PianoRoll.tsx`: mounts the panel; reuses the existing preview state. Panel lives inside the `musicStudio`-gated piano roll.
- Help: new section and real screenshot in `docs/help/music/piano-roll.md` (`images/note-transform-panel.png`).
- docs/MAP.md regenerated; HANDOFF updated.

## Controller decision
`clip.events` (CC, pitch bend) are NOT moved with transformed notes (safest default; nothing invented). Panel text and help say so.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/noteTransforms.test.ts` + `test/pianoRoll.test.ts`: 14 tests, 14 pass, 0 fail.
- Full `npm test`: 2432 tests, 2431 pass, 0 fail, 1 skipped. `npm run build`: succeeded.
- Harness `planning/app/checks/claude-note-transform.mjs` via `planning/hw.ps1 check` (isolated TEMP data): 6/6 passed (preview status, Apply changes notes, one Undo restores exactly, same seed repeats exactly, Cancel changes nothing). Screenshot: `planning/app/shots/claude-note-transform.png`.

## Deviations / follow-ups
- Harness only exercised humanize through Apply (selection = last added note); quantize/swing/groove Apply rely on the unit fixtures plus the shared code path.
- Optional later: move controllers together with notes.
- No qa-engineer review run (not end of a whole stage).
