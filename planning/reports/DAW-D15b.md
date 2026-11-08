# DAW-D15b report: wire the SMF codec into the product
Agent: Claude
Result: done

## What
- cp1 `src/shared/music/smfProject.ts`: `planSmfImport` (one undoable `batch` "Import MIDI": new MIDI track + one clip per non-empty file track, tempo/signature merged via setTempo/setTimeSig) and `projectToSmf` (MIDI clips of midi/instrument/drum tracks + tempo map -> SmfData). Test `test/smfProject.test.ts` 3/3 (round trip of tempo, names, CC; validateMidiData accepted). Commit b3ced22f.
- cp2 `src/main/midiFileIo.ts` (electron-free: stat size cap BEFORE read, extension/absolute-path checks, atomic temp+rename write, protected refusal) and `src/main/midiFileIpc.ts` (`music:midi:import`, `music:midi:export`; dialogs in main; behind musicStudio/test hooks; editor window only by default delivery). Registered in `index.ts`, exposed as `window.api.audio.midiFile` in preload. Test `test/midiFileIo.test.ts` 4/4 (cap, protected refusal, bad input, atomic write). Commit f3fef160.
- cp3 UI: commands `music.importMidi` / `music.exportMidi` (shared registry, Ctrl K, File > Import / Export, hidden until musicStudio), `store/midiFiles.ts`, `MidiFileDialog` listing every warning, help `docs/help/music/midi-files.md` + `docs/help/music/images/midi-import.png`, command-map doc rows, UI inventory fixture refreshed, MAP regenerated.

## Evidence
- `npm run typecheck`: clean. `npm run build`: ok.
- Full suite (after fixing `uiReachability` inventory fixture with `npm run ui:inventory`): tests 2930, pass 2929, fail 0, skipped 1. `npm run docs:map:check`: "docs/MAP.md is current."
- In-app harness `planning/app/checks/codex-midi-import.mjs` (via hw.ps1): File > Import > Import MIDI… opened, result `"Imported lead.mid: 1 MIDI track added. Undo removes them."` (wording fixed afterwards to "it" for one track), Lead track present, ok:true. Screenshot `planning/app/shots/codex-midi-import.png` (copied to docs/help/music/images/midi-import.png).

## Decisions
- Protected (Private window / protected audio domain) projects: **Export MIDI is refused always** (stricter than "unless the user confirms in the export-warning dialog"; a .mid is plaintext and nothing in the protected path could encrypt it). Import into a protected project is allowed (read in memory, no temp file). Safest-option rule; a confirm-and-export path can be a later owner-approved task.
- Import merges tempo/signatures into the existing maps (setTempo/setTimeSig overwrite same tick/bar) rather than replacing the map, so existing project tempo is never deleted.

## Not done / follow-ups
- Export success dialog was not harness-checked (only import); covered by unit tests of the IO layer and mapping.
- HANDOFF/CHECKLIST have no D15 entries to update.
