# DAW-D7b report (remainder of DAW-D7: arpeggio, drag/arrow scale lock, progressions)

Agent: Claude (Haiku 5.5)
Result: partial
Lane: A (develop, montage-maker-dev)

## What changed
- `src/shared/music/scales.ts`: `scaleStepDelta` (arrow step under lock), `snapPitchDelta` (scale-locked drag of the grabbed note), `parseDegrees` (I V vi IV / 1 5 6 4), `progressionMidiCommand` (consecutive diatonic chords, one batch, refuses past clip end), `arpeggioMidiCommand` (arpeggio from selected pitches, one batch, refuses past clip end). `insertChordMidiCommand` now shares the `addNotesCommand` helper; behaviour unchanged.
- `src/renderer/src/store/musicEdits.ts`: `arpeggioCommand`, `progressionCommand` (stale-clip guard, same as chord insert).
- `src/renderer/src/components/music/ScalePadPanel.tsx`: progression field and button (diatonic keys only), "Arpeggio from selected notes" fieldset (pattern, rate, gate, octaves, steps, insert).
- `src/renderer/src/components/music/PianoRoll.tsx`: drag snaps the grabbed note's final pitch when scale lock is on (`pointerMove`); Up/Down arrows step one scale position from the first selected note when lock is on. Lock off keeps the old path exactly.
- `test/scales.test.ts`: four new DAW-D7b tests (step/drag helpers, degree parser, progression, arpeggio).
- `planning/app/checks/claude-scale-pad.mjs`: extended with arrow lock, arpeggio, progression checks (each followed by one Undo). Writes `planning/reports/DAW-D7b-harness.json`.
- `docs/help/music/piano-roll.md`: scale-lock drag/arrow text corrected (was "not locked yet"), progression and arpeggio steps added, screenshot added. `docs/MAP.md` regenerated.
- `docs/help/music/images/scale-chord-arpeggio-panel.png` (via `npm run help:shot`, copied from the harness shot `planning/app/shots/claude-scale-pad.png`).

## Checkpoints
1. Arpeggio UI: done. Insert from selected notes; one undo; disabled with no selection. Harness-checked.
2. Drag and arrow scale lock: done. Pure helpers unit-tested. Arrow path harness-checked (60 to 61 in D major, undo restores). **Drag snapping is unit-tested only; no in-app pointer drag check was run.**
3. Chord progressions: done. Pure function + parser tested; harness checks the status line and undo.
4. Live MIDI input scale lock/fold: **not implemented, deferred.** It changes the live capture path, which the task says needs a senior-engineer design review first, and recording safety is not something to change without that review. Follow-up queued as `planning/queue/3431c-DAW-D7c-live-input-scale-lock.md` (Status: blocked).
5. Help: done (text + one real screenshot).
6. Final checks: done (below).

## Tests (verbatim counts)
- `npm run typecheck`: `tsc --noEmit` produced no errors.
- `node --import ./test/ts-hooks.mjs --test test/scales.test.ts`: `ℹ tests 12`, `ℹ pass 12`, `ℹ fail 0`.
- `node --import ./test/ts-hooks.mjs --test test/pianoRoll.test.ts`: `ℹ tests 7`, `ℹ pass 7`, `ℹ fail 0`.
- `planning/hw.ps1 check planning/app/checks/claude-scale-pad.mjs`: `14/14 passed`.
  - Run 1 (before `npm run build`): stopped at the arpeggio controls because the app build was stale (`Cannot read properties of null`). Not a product failure; fixed by rebuilding.
  - Run 2 (after build): one check was wrong (progression counted only visible notes; chords 2-4 sit outside the grid window). Changed to assert the status line `Inserted 4 chords` plus the undo. Run 3: `14/14 passed`.
- `npm run build`: electron-vite built main, preload and renderer with no errors (after the final source change).
- `npm test` (full): `ℹ tests 2444`, `ℹ pass 2443`, `ℹ fail 0`, `ℹ skipped 1` (same skip as before this task).

## In-app evidence
- Harness shot: `planning/app/shots/claude-scale-pad.png`; help copy: `docs/help/music/images/scale-chord-arpeggio-panel.png`.
- Isolated TEMP data via the harness `startFresh`; `MM_FLAG_MUSIC_STUDIO=1`; window 1280x800.
- Not covered in app: save/reopen of arpeggio and progression notes; audition/playback of inserted chords or arpeggios (no D8 scheduler yet, so nothing is played from this panel); pointer drag snapping; protected-project save/reopen.

## Platform / hardware limits
- Windows 11 only, dev build. No native audio path touched. Nothing here plays audio, so no hardware check was needed.

## Feature matrix
- MU-3 (chord pads and scale lock) stays `planned`. Still open: live-input lock (3431c), audition of pads and arpeggios (needs D8), and the other D7 clauses (drum maps, MIDI effects, pattern clips and clip consolidation belong to other D tasks).

## Decisions
- Codex/Claude decision: drag lock snaps the grabbed note and shifts the whole selection by the same amount, so chord shapes are kept. Safer than per-note snapping, which can collapse intervals.
- Codex/Claude decision: arrow lock uses the first selected note's scale step for the whole selection.
- Codex/Claude decision: arpeggio starts at the earliest selected note and is refused (not truncated) when it runs past the clip end.
- Codex/Claude decision: progression uses the existing "Length ticks" value as each chord's length.

## Deviations
- Did not run `planning/queue` promotion; the D7b queue file is left for the runner. This task's work was taken from the STATE "Next action" text.
- `planning/CODEX-TASK.md` is still uncommitted (runner promotion), per the rule; its STATE block was updated in the working tree only.
- No senior-engineer or qa-engineer review was run (item 4 was not implemented; the rest is UI/pure logic with no architecture change).

## Follow-ups
- 3431c-DAW-D7c (blocked): live MIDI input scale lock/fold. Needs a senior-engineer design review of the capture path first.
- DAW-D8 scheduler is needed before any pad or arpeggio audition.

Agent: Claude (Haiku 5.5)
