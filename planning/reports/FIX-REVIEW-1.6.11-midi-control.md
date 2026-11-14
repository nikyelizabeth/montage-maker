# FIX-REVIEW-1.6.11-midi-control

Agent: Claude
Result: done

## What / why
Fixes the REVIEW-1.6.11 findings on MIDI controller mapping (B2, M1, M2, L1-L3). Touched modules: `src/shared/midiControlMap.ts`, `src/main/midiControlIpc.ts` (pump), `src/renderer/src/store/midiControl.ts`, `src/renderer/src/components/music/MidiLearnDialog.tsx`, tests, `docs/help/music/controllers.md`, DEFERRED-FEATURES, docs/MAP.md.

| cp | Change |
|----|--------|
| 1 (B2) | Record has no dialog row (`MIDI_LEARNABLE_TRANSPORT_ACTIONS`), `learnMidiControl` refuses a new record binding; a stored one is kept and listed as "Not available yet". Help text updated. |
| 2 (M1) | Pump keeps last CC value per input+channel+controller; CC transport fires only on a < 64 -> >= 64 edge (note-on unchanged). State lives in main. |
| 3 (L1) | Pan piecewise: 0 -> -1, 64 -> 0, 127 -> +1. |
| 4 (L2) | `addMidiControlBinding` keeps only known keys in nested source/target. |
| 5 (M2) | `midiControlExtraBindings` + dialog section "Other projects" ("Track not in this project") with Unbind; never auto-deleted. |
| 6 (L3) | `saveMidiControlMap` / `saveProfileMidiControlMap` report ok only when main said ok. |
| 7 | "locate" added to the DEFERRED-FEATURES MIDI controller mapping row. |

## Tests (real output)
- `npm run typecheck`: clean.
- midiControl{Map,Pump,Dispatch,Register,Store}: 37 tests, pass 37, fail 0.
- Full `npm test`: tests 4371, pass 4368, fail 0.
- `npm run build`: built OK. `npm run docs:map`: regenerated.

## Notes / deviations
- Dialog tests are source/pure-helper level (no jsdom render of the dialog); the "no Learn Record button" check asserts the dialog maps only the learnable list.
- No in-app screenshot taken: small row change in an existing dialog; the queued dialog UIREVIEW (3575b) covers it.
- L4 (load generation counter) and L5 (inline list style) not done (optional).
- Pre-existing dirty planning files and untracked `test/j2kProbe.scratch.test.ts` were not touched or committed.
