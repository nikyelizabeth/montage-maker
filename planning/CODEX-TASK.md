## STATE (updated 2026-11-12 by Claude)
Last commit: see git log (cp3 "DAW-E8b cp3 dispatch")
Done: cp1 (src/shared/midiControlStore.ts, AppFile 'midi-control', test 7/7); cp2 complete (MidiControlPump + registerMidiControlIpc, channels midiControl:get/set and event midiControl:action; tests 10/10); cp3 (preload window.api.audio.midiControl get/set/onAction, src/renderer/src/store/midiControl.ts applyMidiControlAction -> musicCommand setTrack gainDb/pan, play/stop/loop; mounted in MusicWorkspace; test/midiControlDispatch.test.ts 4/4; typecheck ok). Record action is NOT dispatched (its stop path lives in RecordInputs.tsx, outside Owns): list as deferred in cp5/report.
cp4 code (learn mode in MidiControlPump + midiControl:learn / midiControl:learned, preload learn/onLearned, MidiLearnDialog.tsx mounted from a "Controller mappingâ€¦" button in the Mixer tools; pump learn test 7/7, typecheck ok). In-app screenshot of the dialog NOT yet taken (no MIDI hardware: binding can't be driven in the harness; open-dialog shot only).
cp5 help section written; cp6 deferred row added (plugin-parameter, send-level, Record).
Full npm test run twice: 4258 pass/2 fail/3 skipped; failures were (1) UI-layer allowlist (fixed: dialog IPC moved into store/midiControl.ts, test passes alone) and (2) rtEngine timing flake under load (passes alone, 30.8 s); typecheck ok when run alone.
DONE (2026-11-12): npm run build ok; in-app shot planning/app/shots/daw-e8b-midi-learn-1366x768.png (check daw-e8b-midi-learn.mjs); UIREVIEW queued as planning/queue/3575c1-UIREVIEW-DAW-E8b.md; report planning/reports/DAW-E8b.md.
Next action: none (task done).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Id: DAW-E8b
Release: 1.6.11
Lane: A
Size: large
Depends: none (E8 cp1 is committed)
Owns: src/shared/midiControlMap.ts, src/shared/midiControlStore.ts (new), src/main/midiControlIpc.ts (new), src/main/index.ts (registration only), src/renderer/src/components/music/MidiLearnDialog.tsx (new), src/renderer/src/store/midiControl.ts (new), test/midiControl*.test.ts, docs/help/music/controllers.md, docs/MAP.md
Must-not-touch: native/audio-service (input comes from the existing 1.6.7 lease path, no native change), src/main/midiRecordingCapture.ts, src/main/midiCaptureHost.ts, stable 1.2.0 checkout, real user data, planning/CODEX-TASK.md

## Goal
Finish DAW-E8 (3575): wire the pure mapping table in `src/shared/midiControlMap.ts` (done in 3575) to live input, per-profile storage, the learn UI and the on-screen transport/track controls.

## Remaining checkpoints
1. cp1 per-profile storage: mapping table stored in profile settings (not in the project file), read with `validateMidiControlMap`; a hostile or oversized stored table is dropped with a notice, never partially applied. Done when: test proves a project save/reopen contains no mapping and a corrupt stored table yields an empty map.
2. cp2 live input pump: while the map is non-empty, the main process reads MIDI input from the audio service through the existing 1.6.7 lease path (not the renderer) and calls `midiControlAction` per message. Done when: a unit test with a stub lease feeds packets and dispatches; no new native code.
3. cp3 single dispatch path: `setTrack` and `transport` actions call the same store functions the on-screen volume/pan/play/stop/record/loop controls call. Done when: test asserts the mapped action and the button produce identical store calls.
4. cp4 learn dialog: "Learn" button on a track volume/pan control and on each transport button; the next usable message binds; duplicate/conflict messages from `addMidiControlBinding` shown verbatim; unbind and clear-all. Done when: dialog opens, binds one message, and the refusal text appears (in-app check, 1 screenshot, 7 themes only if the dialog is shown in the UI shot set).
5. cp5 help + limits: docs/help/music/controllers.md section "Controller mapping" lists supported messages (CC, note-on), no SysEx, no pitch bend, no MPE per-note mapping, MIDI Clock/MTC sync not included (planned); plugin-parameter and send-level targets are not yet included (see below).
6. cp6 plugin-parameter and send-level targets (DAW-E3 dependency): add targets only if the DAW-E3 plugin parameter API exists on develop; otherwise document as deferred in DEFERRED-FEATURES.md.

## Manager decisions (decided by the previous session, DAW-E8)
- Mapping table is per profile and never project content (decided: storage in profile settings, so a mapping cannot carry project data between profiles).
- Transport accepts CC or note-on; track volume and pan accept CC only (decided in the pure table).
- Transport press = note-on or CC value >= 64; volume = value/127; pan = value/127*2-1 (decided in the pure table).
- Duplicate source, duplicate target and duplicate id are refused with a message; an unbound target can be re-learned.
- Send-level and plugin-parameter targets are NOT in 3575 (deviation from the task list, recorded in the report). Re-add them only in cp6.
- MIDI Clock/MTC sync is NOT in scope (planned; record in the traceability matrix).

## Commit rule
Commit each checkpoint on develop as `1.6.11 control: DAW-E8b cpN ...`; run `npm run typecheck` and the touched test files per checkpoint; full `npm test` + `npm run build` before the last checkpoint commit; `npm run docs:map` after source changes.


## Runner 2026-11-12T16:24:58: held ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

## Manager 2026-11-12 17:15 PT
Continue the remainder (index.ts wiring, renderer dispatch, learn dialog, help). No unmet dependency: E8 mapping table + E8b storage/input pump are committed. Report partial with the next checkpoint if you stop; never 'waiting'.


## Runner 2026-11-12T18:07:17: held Ã¢â‚¬â€ agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

## Manager 2026-11-12 18:33 PT (2nd re-queue)
Continue from STATE. Write 'Result: partial' (never 'waiting') unless a dependency is truly missing from develop; for G1 do checkpoint 1 (MCU/HUI protocol layer, no E8 dependency) now.


## Runner 2026-11-12T18:55:37: held â€” agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

## Manager 2026-11-12 19:04 PT (3rd re-queue)
Nothing is blocked. Finish: open the dialog in the built app via the harness (no MIDI hardware is fine: screenshot the empty/'no inputs' state), npm run build, write the UIREVIEW follow-up queue file, Status: done. Do NOT write 'waiting'.
