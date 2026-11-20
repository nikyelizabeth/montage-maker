# DAW-E8b report (cp1-cp6, closing session)
Agent: Claude
Result: done

## What
- cp1-cp3 (earlier sessions): per-profile mapping storage, input pump over the 1.6.7 lease commands, renderer dispatch through the same musicCommand/transport functions as the on-screen controls.
- cp4: pump learn mode, `midiControl:learn` / `midiControl:learned`, `MidiLearnDialog.tsx` (Learn per target, verbatim refusals, Unbind, Clear all) opened from Mixer > Tools > "Controller mapping…".
- cp5: help section "Controller mapping" in docs/help/music/controllers.md. cp6: plugin-parameter, send-level and Record targets recorded in planning/roadmap/DEFERRED-FEATURES.md.
- This session: `npm run build` and an in-app check of the open dialog (new `planning/app/checks/daw-e8b-midi-learn.mjs`).

## Commits
e95601de, 48c75a2e, 208ab97e, 1345e3df, 022144ab, 084e20ba, 1c80de03 (earlier); closing commit: see git log ("DAW-E8b close").

## Tests
- Per checkpoint: midiControlPump 7/7, midiControlRegister, midiControlDispatch 4/4, midiControlStore 7/7, typecheck clean.
- Full `npm test` (previous session): 4258 pass / 2 fail / 3 skipped; failures were the UI-layer allowlist (fixed, passes alone) and an rtEngine timing flake under load (passes alone). Not re-run this session (no source change).
- `npm run build`: succeeded (main, preload, renderer built; only the existing INEFFECTIVE_DYNAMIC_IMPORT warnings).

## In-app check
`planning/app/checks/daw-e8b-midi-learn.mjs`, 1366x768, Mirage theme, no MIDI hardware: the dialog opens and lists Play/Stop/Record/Loop plus volume and pan for 4 tracks, all "Not bound". Shot: planning/app/shots/daw-e8b-midi-learn-1366x768.png.
Finding: the dialog is only 262 px wide and the rows do not align in columns (queued for UIREVIEW). Only the empty state was shot; the armed, bound and refusal states need hardware or a stub (untested in-app, covered by unit tests).
No concept board exists for this dialog, so the board difference table is replaced by the UIREVIEW against shared components.
Other themes not shot (the UIREVIEW re-shoots in every theme after 3575c).

## Not done / deferred
- Record action dispatch (outside Owns; review fix queued as 3575c), plugin-parameter and send-level targets (DEFERRED-FEATURES.md).

## Follow-ups
- planning/queue/3575c1-UIREVIEW-DAW-E8b.md (UI review, Depends on 3575c).

## Re-promotion 2026-11-20 (Claude)
Agent: Claude. Result: done. The runner promoted DAW-E8b again; every checkpoint was already committed
(cp1 48c75a2ed, cp2 208ab97e5/1345e3df1, cp3 022144ab8, cp4 084e20ba5, cp5/cp6 1c80de03b, close 42d56933b),
UIREVIEW 3575c1 ran (a20c2bb7f FAIL), fix 9841ac6fd, re-review PASS 9e3eedd76. Nothing redone, no code changed.
Re-run: `node --import ./test/ts-hooks.mjs --test test/midiControlMap.test.ts test/midiControlStore.test.ts
test/midiControlPump.test.ts test/midiControlIpc.test.ts test/midiControlDispatch.test.ts` -> tests 34, pass 34, fail 0.
No follow-up queue file needed.
