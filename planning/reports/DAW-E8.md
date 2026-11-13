# DAW-E8 report: MIDI learn and control surfaces (checkpoint 1 of 6)

Agent: claude (haiku)
Result: partial
Lane: A (montage-maker-dev, develop)

## What was done
- `src/shared/midiControlMap.ts` (new, pure, no I/O): mappable message parse (channel CC 0xB0 and note-on velocity > 0 only; channel 0-15, data 0-127), learn (`learnMidiControl`: next usable message binds, others `ignored`), duplicate source / duplicate target / duplicate id refused with a message, unbind (`removeMidiControlBinding`), clear-all (`clearMidiControls`), action descriptor (`midiControlAction`: track volume value/127, pan value/127*2-1, transport press = note-on or CC >= 64), stored-table validation (`validateMidiControlMap`: caps 256 bindings, drops unknown fields, refuses the whole table on any bad entry).
- `test/midiControlMap.test.ts` (new): 7 tests for learn, transport sources, range/status parsing, duplicates, unbind/clear, dispatch descriptors, stored-table validation.
- `docs/MAP.md`: regenerated with `npm run docs:map` (small diff, 5 lines).

## Tests (real output)
- `npm run typecheck`: exit clean (tsc printed no errors).
- `node --import ./test/ts-hooks.mjs --test test/midiControlMap.test.ts`:
  ```
  ✔ learn binds the next usable CC message to the chosen target; other messages are ignored
  ✔ transport accepts a CC or a note-on; a note-off never binds
  ✔ out-of-range or non-status bytes never parse
  ✔ duplicate source and duplicate target are refused with a message
  ✔ unbind removes one binding and clear-all empties the table
  ✔ a mapped message dispatches the same action descriptor for volume, pan and transport
  ✔ stored mapping tables are validated and normalised; hostile entries refuse the whole table
  ℹ tests 7  ℹ pass 7  ℹ fail 0  ℹ skipped 0
  ```
- Full `npm test`, `npm run build`: NOT run (checkpoint 1 is not the last commit of the task; run in the last checkpoint).

## Not done (moved to queue file 3575b-DAW-E8b-midi-learn-wiring.md)
- cp1 per-profile storage, cp2 live input pump via the existing 1.6.7 lease path, cp3 single dispatch path shared with on-screen controls, cp4 learn dialog and in-app check, cp5 help page and limits, cp6 plugin-parameter and send-level targets.
- Reason for partial: wiring live input, profile storage, the shared dispatch and the learn UI touch main, renderer and the MIDI lease path, which need more review than this session had. The pure rules are finished and tested so the wiring can build on them.

## Deviations
- Send-level and plugin-parameter targets are not in checkpoint 1. Plugin-parameter targets depend on DAW-E3; send levels have no pure target yet. Both are in cp6 of the follow-up.
- MIDI Clock/MTC sync is not in scope (per the task); it is planned, not implemented. Traceability matrix entry not added in this checkpoint.

## Readiness check
- Pure mapping table independent of renderer and native code; no security boundary changed; mappings carry no project data (validated stored table only). No MIDI input path was changed.

## Working tree notes
- `planning/CODEX-TASK.md` was already modified (85-line manager/runner change) before this session; it is not committed here. This session's edits to it (STATE block, Status) are left in the working tree for the manager.
- Other dirty paths at entry (planning images, deleted queue files, untracked `Testing/`, `vendor/ffmpeg-public-safe/`, `native/audio-service/src/PluginHost.cpp.tail.txt`, `test/j2kProbe.scratch.test.ts`) were not touched or committed.
