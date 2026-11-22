# Task: 1.8.7 slice A - MIDI effects rack (M87-midi-fx)

Status: queued
Model: sonnet
Id: M87-midi-fx
Release: 1.8.7
Lane: A
Size: small
Depends: M87-racks-runtime
Owns: src/shared/music/, src/shared/audioProtocol.ts, native/audio-service/src/PolySynth.h, native/audio-service/src/SourceHost.h, native/audio-service/src/Main.cpp, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts; exact seeded MIDI golden fixtures added here; npm run build:native; planning/hw.ps1 test-native; npm test and npm run build once before the last commit
Output: commit sha(s), report with test output

Preservation: MS-7 (existing arpeggiator is reused, not rebuilt; the existing NoteRepeat.h arpeggiator is the baseline).
Binding acceptance: planning/roadmap/drafts/1.8.7/508003-delay-reverb.md lines 26-38.

## Goal and acceptance
Using the existing arpeggiator as baseline, add note echo, chord generator, seeded randomizer, velocity curve and note-length transforms in the existing MIDI operation chain. Done when exact-note golden fixtures cover ordering, seeded repeatability, echo bounds, transport seek/loop/stop note-off and export parity, and the original MIDI stays editable (transforms are non-destructive).

Journey: J1.

## Numbered checkpoints
1. Audit the MIDI operation chain and NoteRepeat.h; record the insertion point and the seed source. Done when recorded in the report.
2. Implement the five transforms as pure functions in src/shared/music/ with seeded RNG, then wire into the chain. Done when the golden fixtures pass.
3. Transport seek/loop/stop note-off test, export parity, `planning/hw.ps1 test-native`, help section; commit `1.8.7 music: M87-midi-fx ... (Claude)`. Update STATE first.

## Manager decisions
- Pure product logic in src/shared/music has no Node/Electron imports.
- Seeds and parameters are saved with the project so reopen is deterministic.
- Tests never read planning/.
