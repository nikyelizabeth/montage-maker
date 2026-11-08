## STATE (updated 2026-11-08 by Claude)
Last commit: f3fef160 (cp3 commit follows)
Done: cp1, cp2, cp3
Next action: none; task done.
Failing: none
Files in progress (uncommitted): none after the final commit

# Task

Status: done
Model: sonnet
Id: DAW-D15b
Release: 1.6.9 DAW MIDI and instruments
Lane: A
Size: medium
Depends: DAW-D15 cp1 (smf.ts codec, committed)
Owns: src/shared/music/smfProject.ts, src/main (MIDI import/export IPC handler only), src/renderer/src/components/music (menu/command entry), test/smfProject.test.ts, docs/help/music, planning/reports/DAW-D15b.md
Must-not-touch: audio service/native code, video timeline, stable data paths, watcher/release scripts

# Goal
DAW-D15 shipped only the pure codec `src/shared/music/smf.ts` (parseSmf/writeSmf, tested). Wire it into the product. Read docs/MAP.md, the music README and docs/SECURITY.md (protected import) first.

## Checkpoints
1. Pure mapping `smfProject.ts`: SmfImport -> MidiData clips (new ids, one clip per track, track names -> new MIDI tracks, tempo/sig -> project TempoMapData via one undoable op "Import MIDI"), and project MIDI clips + tempo map -> SmfData. Done when a test round-trips tempo, names, CC through project data and validateMidiData accepts the result.
2. Main process: open/save dialog + read/write via the existing jobs/dialog path; size cap before read; protected (Private window) projects never write plaintext temp files and refuse export to unencrypted location unless the user confirms in the existing export-warning dialog. Surface `warnings` in a dialog list (nothing dropped silently). Done when a test covers the cap and a protected-project refusal.
3. UI: File > Import MIDI / Export MIDI commands through the shared command registry (Ctrl K searchable), hidden until wired; help page docs/help/music/midi-files.md, one harness screenshot. Final: typecheck, full npm test, build, report, log line.

## Manager decisions
- Format 1 export with track 0 as tempo map; ramps become steps with a warning.
- SMPTE and format 2 files are refused with the parser's message; unsupported meta (text, markers, key signature) are reported as warnings, not stored (store as unknown fields only if the project model gains a slot).
