# FIX-instrument-discoverability
Agent: claude
Result: partial (code + tests done; harness shots not taken)

## What
- New `TrackInstrumentButton.tsx` (+ `trackInstrument.css`): shows the current instrument name, opens a dialog with the existing `InstrumentPicker` and `SamplerEditor` (same `setInstrument` command, one undo step). Drum tracks dispatch `OPEN_LOWER_EVENT` with `drums`; `LowerPanel.tsx` now handles it (`setTab 'drums'`).
- Shown in the Arrange track header (`Arrangement.tsx`) and the track inspector (`MusicInspector.tsx`, instrument-host tracks previously only showed "Saved track data is kept"). Hidden on compact lanes. Audio/bus/folder tracks get nothing. The piano-roll menu is untouched.

## Checks (real output)
- `npm run typecheck`: clean.
- `test/trackInstrumentButton.test.tsx`: 3 pass, 0 fail.
- UI/command gate (qaUi, shortcutSnapshot, automation*, uiSecurity*): 113 pass, 0 fail.
- `npm test`: tests 7265, pass 7253, fail 0, skipped 12.

## Not done
- Harness shots (Arrange with instrument + drum track, Mirage + Light, 1920x1080 and 1366x768): no existing check creates instrument/drum tracks; writing one was not done this session. Header truncation is therefore unverified by eye. Follow-up: a harness check with shots.
- Dialog interaction (choosing a preset via the button) is covered by the unchanged InstrumentPicker command path, not by a new component test.
