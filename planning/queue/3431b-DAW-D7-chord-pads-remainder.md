# Task

Status: ready
Model: sonnet
Id: DAW-D7b
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D7 (checkpoints 1-2 done: src/shared/music/scales.ts, test/scales.test.ts, ScalePadPanel.tsx, claude-scale-pad.mjs 7/7)
Owns: src/shared/music/scales.ts, test/scales.test.ts, src/renderer/src/components/music/ScalePadPanel.tsx, src/renderer/src/components/music/PianoRoll.tsx (only the lock/arp wiring), src/renderer/src/store/musicEdits.ts (only additions), planning/app/checks/claude-scale-pad.mjs, docs/help/music/piano-roll.md, docs/MAP.md, planning/reports/DAW-D7b.md, planning/CODEX-TASK.md (STATE), planning/CODEX-LOG.md
Must-not-touch: stable install paths, watcher/release scripts, PAUSE, queue-b/, merge-b/, AGENT-* files, live MIDI capture path unless the checkpoint says so
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/scales.test.ts test/pianoRoll.test.ts; planning/hw.ps1 check planning/app/checks/claude-scale-pad.mjs; full npm test + npm run build once before the final commit

## Goal
Remainder of DAW-D7 (scale/key/chord tools, MU-3 chord pads, scale lock/fold, arpeggiator). Checkpoints 1-2 (pure tools, scale-lock and chord-insert commands, piano-roll panel with note-entry lock, harness 7/7, help section) are done in DAW-D7.

## Remaining checkpoints
1. Arpeggiator UI: expose `arpeggiate` as an "Insert arpeggio" action on a selected chord or the selected notes (pattern, step, gate, octaves; one undo; keep hidden or labelled if not yet playable). Pure logic already tested.
2. Piano-roll drag and arrow-key moves honour the scale lock (in-scale steps for arrows; drag snaps the final pitch). Add a test for the pure step helper.
3. Chord progressions: a short list of degrees per clip (e.g. I-V-vi-IV in the key) inserted as consecutive chords; refuses past clip end. Pure function + test first.
4. Live MIDI input scale lock/fold: apply the lock to recorded takes only if the take path can do it without changing recording safety. Senior-engineer design review before implementing (new capture-path behaviour). If not safe, record `needs owner` in the report and skip this item.
5. Help: update docs/help/music/piano-roll.md for each newly exposed control with a truthful tutorial and a real screenshot via `npm run help:shot`.
6. Final: full npm test + npm run build once, docs:map regenerated, report planning/reports/DAW-D7b.md with verbatim counts, CODEX-LOG line, commit subject `1.6.8 DAW: DAW-D7b ... (Claude)`. Feature matrix row MU-3 stays `planned` until items 1-4 are proven; say which clauses remain (drum maps, MIDI effects, pattern clips and clip consolidation belong to other D tasks).

## Done when
Items 1-3 (and 4 or its recorded needs-owner stop) are committed with harness or unit evidence, and the report lists every clause of the MU-3 and goal acceptance that is still open.
