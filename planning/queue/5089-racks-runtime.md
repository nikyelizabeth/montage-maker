# Task: 1.8.7 slice A - rack layers, splits and macros at runtime (M87-racks-runtime)

Status: queued
Model: sonnet
Id: M87-racks-runtime
Release: 1.8.7
Lane: A
Size: small
Depends: M87-racks-model
Owns: src/shared/music/, src/shared/audioProtocol.ts, native/audio-service/src/PolySynth.h, native/audio-service/src/SourceHost.h, native/audio-service/src/Main.cpp, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts; deterministic boundary-key/velocity fixtures added here; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), report with test output and RT check output

Preservation: MS-6.
Binding acceptance: planning/roadmap/drafts/1.8.7/508003-delay-reverb.md lines 26-38.

## Goal and acceptance
Execute rack layers/splits/macros through the SAME source host and PDC as today. Done when a deterministic boundary-key/velocity score renders the correct active voices, note-off/sustain reaches every layer, capped polyphony handles overload, macros automate and undo, and state reopens without stuck notes.

Journey: J1.

## Numbered checkpoints
1. Audit PolySynth.h/SourceHost.h voice allocation and note-off path; record the voice cap and the layer hook point. Done when the file:line list is in the report.
2. Implement zone selection, layer voices and macro automation in the existing path; capped voices with graceful overload. Done when the boundary-key fixture and polyphony-overload test pass.
3. Stuck-note-on-reopen test, RT check (`planning/hw.ps1 test-rt`), help section; commit `1.8.7 music: M87-racks-runtime ... (Claude)`. Update STATE first.

## Manager decisions
- Real-time thread: no allocation, no locks, no IPC or disk wait.
- Native/RT: sonnet (owner model rule). No new process.
- Tests never read planning/.
