# DAW-D7 report: scale, key, chord pads, scale lock and arpeggiator

Agent: Claude (Haiku 5.5)
Result: partial
Lane: A (develop, montage-maker-dev)

## What was done
- **Checkpoint 1 (bd39c70)**: `src/shared/music/scales.ts` (pure): scales (major, minors, modes, pentatonics, blues, chromatic), chord types, `scaleLockPitch` / `lockNotesToScale` (nearest, ties go down; up/down modes), `chordPitches` (inversions, close/open/drop2 voicing, range-checked), `diatonicChordPads` (one triad per degree for seven-note scales), `arpeggiate` (up/down/upDown/order, octaves, gate, integer ticks). Tests `test/scales.test.ts`.
- **Checkpoint 2 (e788464)**: `scaleLockMidiCommand` and `insertChordMidiCommand` return one `batch` command each (one undo step), refuse unknown or duplicate selections, chords past the clip end, and invalid data; they run `validateMidiData`.
- **Checkpoint 3 (uncommitted at the time of writing; see the final commit)**: `ScalePadPanel.tsx` in the piano roll toolbar ("Scale and chords…"): Key and Scale, "Lock selected notes to scale" (or all notes), "Scale lock for note entry" (applies to Add note and double-click entry only), diatonic chord buttons with Inversion, Voicing, Start tick and Length ticks. `musicEdits.ts` gained `scaleLockCommand` and `insertChordCommand` (stale-clip guard, same as transforms). `PianoRoll.tsx` passes the lock into `add()`.
- **Checkpoint 4**: harness `planning/app/checks/claude-scale-pad.mjs`, report `planning/reports/DAW-D7-harness.json`, screenshot `planning/app/shots/claude-scale-pad.png`; help section in `docs/help/music/piano-roll.md` with `docs/help/music/images/scale-chord-panel.png` (copied with `npm run help:shot`).

## Tests and checks (verbatim counts)
- `node --import ./test/ts-hooks.mjs --test test/scales.test.ts`: `ℹ tests 8 / pass 8 / fail 0` (after checkpoint 2).
- `node --import ./test/ts-hooks.mjs --test test/pianoRoll.test.ts test/scales.test.ts test/noteTransforms.test.ts`: `ℹ tests 22 / pass 22 / fail 0`.
- `npm run typecheck`: clean (no output, exit 0) after each checkpoint.
- `npm test` (final, full suite): `ℹ tests 2440 / pass 2439 / fail 0 / skipped 1`.
- `npm run build`: built main, preload and renderer after the last source change (no errors).
- `planning/hw.ps1 check planning/app/checks/claude-scale-pad.mjs`: `7/7 passed`
  - scale lock on entry moves C4 to B3 in D major: PASS
  - note entry without lock keeps pitch 60: PASS
  - lock apply folds every note into D major (one step): PASS
  - one Undo restores the pre-lock notes: PASS
  - chord pad inserts three notes: PASS (before 2, after 5)
  - chord status reports one undo step: PASS
  - one Undo removes the whole chord: PASS
- First harness run failed with `missing midi-scale-open` because the built app was stale; after `npm run build` it passed. Recorded here so the evidence is not mistaken for a first-run pass.

## Not done (remainder, see planning/queue/3431b-DAW-D7-chord-pads-remainder.md)
- Arpeggiator is pure logic only; no UI yet.
- Scale lock does not apply to piano-roll drag or arrow-key moves, nor to live MIDI input or recorded takes.
- Chord progressions are not implemented.
- Chord pads write notes into the clip; they are not auditioned from the panel (audition waits for the scheduler path).
- Controllers (`clip.events`) are not changed by lock or chord insert, by design (matches the D6b decision).
- MU-3 and the goal's copied acceptance remain open: drum maps, MIDI effects, pattern clips and clip consolidation belong to other D tasks.

## Platform limits
- Verified only on this Windows dev build with the isolated TEMP profile. No hardware MIDI input was exercised; the note-entry lock is UI-only.

## Decisions (safest option)
- Lock on entry is a session toggle, not saved in the project (no new project field, no format change).
- Chord insert uses explicit start and length inputs rather than an implicit cursor, so the write position is visible.
- Ties in scale lock move down (deterministic).

## Deviations
- Task text says "Audit current code first"; the audit found D6 and D6b done, so the work started at the pure scale tools.
- `planning/CODEX-TASK.md` was already modified in the working tree on entry (runner promotion of DAW-D7). It was not committed by this agent; STATE is updated in the working copy only.

## Follow-up
- `planning/queue/3431b-DAW-D7-chord-pads-remainder.md` (Status: ready, Model: sonnet, because item 4 touches the capture path).
