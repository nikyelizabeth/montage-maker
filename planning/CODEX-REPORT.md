See planning/reports/NATIVE-builtin-fx-tempo-map-wiring.md

Journey status: no journey change. Graphs without a synced insert are byte-identical to before; synced delay / chorus / flanger now follow the project tempo map (Sync is still hidden until the editors 3589h / 3589i).

Agent: claude-opus
Result: done.
- Protocol 24: graph `tempo: [[timelineSample, bpm], ...]` parsed natively (Main.cpp parseGraph) and validated in TS; field-level gate: `tempo` or chorus/flanger kinds 12/13 need 24.
- music/graphTempo.ts: project tempo map -> timeline-sample segments with the metronome's own ticksToSamples (120 -> 90 at bar 3 = [[0,120],[192000,90]] = the click sample); ramps stepped per 1/16 with exact edges; invalid map = none (manual time).
- Written only when a chain has a synced insert (other graphs byte-equal).
- Service: synced 1/8 delay live == export, echoes at 250.000 / 333.333 ms (+-1 sample); synced chorus and flanger live == export.
- Tests: typecheck clean; full npm test 4484 pass / 0 fail (3 skipped); test:native 114 pass / 0 fail; build ok; MAP current.
- Deviation: one wiring line in src/shared/audioPlayback.ts (sectionToGraph), outside Owns.
