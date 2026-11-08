Task: REVIEW-1.6.6 · Result: done

Changes:
- `src/shared/music/model.ts`: `removeTrack` now also drops the track's take lanes, the takes only those lanes used, and its comps. Before, the post-command validation (`validateComping`) refused removing any track that had takes or comps, so a recorded track could not be deleted (C4 and C7 interacted badly).
- `test/musicComping.test.ts`: new test for that case.

Commits:
- 582b874 1.6.6 DAW review: REVIEW-1.6.6 removing a track now also removes its take lanes, takes and comps

Checks:
- `npm run typecheck`: clean.
- `musicComping` 7/7 (incl. new). `musicMixer`, `musicModel`, `musicClipEdit`, `channelLayout`, `musicOutputRouting`: 52/52 pass. No failures.

Review notes (commits 143de01 C1, 05df1f4 C4, 522eeec C6, 178c8bd C7, read as diffs):
- C1: layout registry, routing defaults, validation and limits-register rows E match the task; tests cover them.
- C4: takes/lanes/comps are data plus pure logic, with unknown fields kept and edits as undo steps via the music commands. One defect fixed (above).
- C6: split, slip, duplicate, gain, fades and batch are typed commands with labels. Every command goes through `applyMusicCommand`, so each is one undo step and the input is never mutated. Reverse, consolidate and bounce arrived later in C12.
- C7: track types, folders, sends, polarity, loop/punch and memory markers are validated and have tests, including unknown-field survival on save and load.
- Not checked beyond the commit messages: the feature matrix and UI "planned" labels. Only `docs/DAW-AUDIO-SERVICE.md` mentions C4/C6/C7; CHECKLIST and HANDOFF have no such entries. Whether every unbuilt control (split/drag UI, sidechain/VCA/macros) is labelled "planned" is unverified.

Agent findings: none consulted.

Deviations / open questions:
- My first attempt to append the test used a shell write and was denied; I redid it with Edit.
- `addTakes` does not check for a duplicate take id or a missing source itself. The post-command validation catches both, so the result is a refusal with a generic "takes and comps" reason. Not changed.

In-app checks: none (no UI behaviour changed).

Manual checks needed: confirm in Music Studio that each unbuilt control (clip split/drag, sidechain/VCA/macros) is labelled "planned" or absent.
