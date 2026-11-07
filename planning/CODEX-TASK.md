# 3436ca DAW-CARRY-3c part 2: harness, round trip, notice, final checks

Status: done
Model: sonnet
Id: 3436ca
Release: 1.6.8 DAW MIDI and instruments
Lane: A
Size: small
Depends: 3436c
Owns: src/renderer/src/components/music/MusicWorkspace.tsx, src/renderer/src/components/music/ArrangementLanes.tsx, test/musicComping.test.ts, docs/help/music/*.md, planning/app/checks/daw-carry-3c-*.mjs, planning/reports/3436ca.md
Must-not-touch: native/**, src/shared/montage/**, src/shared/music/model.ts format fields, stable paths, watcher/release scripts, PAUSE

## Goal
Finish 3436c: prove the take-lane UI in the real app and remove the stale notice.

## Manager decisions
- Take lane UI is `TakeLanesPanel` (ArrangementLanes.tsx), picks go through `pickTakeCommand` (musicEdits.ts) -> one `setComp` ("Set comp").
- Comp playback stays gated with the label "Comp playback not available yet" until 3436d.
- Pick refusals: unknown take, non-positive length, range outside the take, bad fade length.

## Checkpoints
- cp1: replace the stale `music-takes-notice` text in MusicWorkspace.tsx (says take selection is unavailable). Done when: grep finds no "unavailable in this version" and typecheck is clean.
- cp2: round-trip test: save/reopen keeps takes, lanes, comps and unknown fields (JSON stringify/parse of a section through readMusic). Done when: `node --import ./test/ts-hooks.mjs --test test/musicComping.test.ts` passes.
- cp3: harness check `planning/app/checks/daw-carry-3c-takes.mjs` via `planning/hw.ps1 check`: records a take lane, picks, saves, reopens, comp still there; label "Comp playback not available yet" is shown; screenshot path in the report.
- cp4: help page docs/help/music for take lanes and comping. Done when: the page exists and matches the UI.
- Final: `npm test` and `npm run build` once.
