# MX-midi-fx-ui report (completes MX-midi-fx)

Agent: Claude
Result: done (harness paused)

## What / why
- `src/renderer/src/store/musicEdits.ts`: `setTrackMidiFx(trackId, midiFx|null, {coalesce})` = one `setMidiFx` step ("Change MIDI FX").
- `src/renderer/src/components/music/MidiFxPanel.tsx` (new, shared `ui` components only): add (kind picker), remove, move earlier/later, bypass (device stays in chain), per-device sliders/selects for note echo, chord generator, randomizer (+ new seed), velocity curve, note length; note repeat shown as a reference only; unknown kinds kept, shown bypassed; unreadable chain kept and offered "Remove MIDI FX". Slider drags coalesce into one step.
- Mounted under `RackPanel` in `MusicInspector.tsx` TrackBody (instrument/MIDI tracks; musicStudio only, as the inspector is).
- Native live emit: NOT done and not needed here. MIDI FX are "planner/snapshot only" (`planMidiFx`, `compileMidiFxSnapshot`); no engine reads the chain yet, so the UI edits the saved chain only. Honest note for follow-up: a live native reader would be a separate hw.ps1 task. No RT code touched.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/midi-fx-ui.test.tsx` + `test/midi-fx.test.ts`: 11 tests, pass 11, fail 0 (add = one undo step "Change MIDI FX", bypass keeps device, reorder, undo restores, delete, remove chain).
- qaUi set (qaUi, shortcutSnapshot, automation*, uiSecurity*): 113 tests, pass 113, fail 0.
- Full `npm test`: tests 7449, pass 7437, fail 0 (rest skipped).
- `npm run docs:map`: regenerated docs/MAP.md.
- Harness paused (NO-APP-HARNESS): no app screenshots.

## Follow-ups
- Native live MIDI FX path (engine reader of the POD snapshot) if wanted: separate task with hw.ps1.
- Queue file 2300a12b-MX-midi-fx-ui.md is satisfied by this session (status set to done).
- Help page is lane B.

## Deviations
Tree had unrelated uncommitted changes (ui baselines, styles.css, nodeEdit.ts); not touched or committed.
