# Task

Status: queued
Model: sonnet
Agents: claude
Id: FIX-REVIEW-1.6.11-midi-control
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-E8b
Owns: src/shared/midiControlMap.ts, src/main/midiControlIpc.ts, src/renderer/src/store/midiControl.ts, src/renderer/src/components/music/MidiLearnDialog.tsx, test/midiControl*.test.ts, docs/help/music/controllers.md, planning/roadmap/DEFERRED-FEATURES.md, docs/MAP.md
Must-not-touch: native/audio-service, src/main/midiRecordingCapture.ts, src/main/midiCaptureHost.ts, stable 1.2.0 checkout, real user data

## Goal
Fix the REVIEW-1.6.11 findings on MIDI controller mapping (planning/reports/REVIEW-1.6.11.md: B2, M1, M2, L1-L3).

## Checkpoints
1. B2 Record hidden until it works: the learn dialog shows no Record row and refuses a new `record` binding; a stored `record` binding stays in the table (keep data) but is listed as "Not available yet". Help controllers.md line "Each row is one target" no longer names Record. Done when: a jsdom/unit test asserts no "Learn Record" button; help text matches.
2. M1 rising edge for CC transport: the pump keeps the last value per source and dispatches a transport action only when a CC crosses from < 64 to >= 64 (note-on unchanged). Done when: test feeds CC 64..127 sweep to a Loop binding -> exactly one action; 127,0,127 -> two.
3. L1 pan centre: CC 0 -> -1, 64 -> 0, 127 -> +1 (piecewise). Done when: midiControlMap test asserts the three values.
4. L2 normalise nested fields: stored source/target keep only known keys. Done when: test with extras inside source and target returns them stripped.
5. M2 orphan bindings: bindings whose trackId is not in the open project are listed under "Other projects" with label "Track not in this project" and an Unbind button. Done when: jsdom/unit test with one orphan binding shows its Unbind.
6. L3 renderer save reports ok only when main said ok. Done when: unit test with an absent bridge returns ok false.
7. Add "locate" to the DEFERRED-FEATURES MIDI controller mapping row (task scope 3575 listed it; not built).

## Tests
`npm run typecheck`; `node --import ./test/ts-hooks.mjs --test test/midiControlMap.test.ts test/midiControlPump.test.ts test/midiControlDispatch.test.ts test/midiControlRegister.test.ts`; `npm run docs:map` after source changes. Full npm test + build before the last commit.

## Manager decisions (made by REVIEW-1.6.11)
- Record is hidden, not removed from the model: the target type stays so a stored binding survives (keep data over delete).
- Edge state lives in main (pump), not in the renderer, so a pop-out window can never double-fire.
- Orphan bindings are shown, never auto-deleted.
- L4 (load generation counter) and L5 (inline list style) are optional in this task; do them only if they fit.

## Commit rule
One commit per checkpoint group as `1.6.11 control: FIX-REVIEW-1.6.11 cpN ... (<Agent>)`. UI change is small (rows hidden/added in an existing dialog): no separate UIREVIEW; the 3575b UIREVIEW covers the dialog if it is still queued, else note in the report.
