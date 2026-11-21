# Task: 1.8.7 slice B - capture performance to arrangement (M87-launcher-arrangement)

Status: queued
Model: sonnet
Id: M87-launcher-arrangement
Release: 1.8.7
Lane: A
Size: small
Depends: M87-launcher-record
Owns: src/shared/music/, src/shared/audioProtocol.ts, native/audio-service/src/PolySynth.h, native/audio-service/src/SourceHost.h, native/audio-service/src/Main.cpp, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the capture fixture tests; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), report with sample-accuracy output, screenshot paths

Preservation: MS-2. Binding acceptance: planning/roadmap/drafts/1.8.7/508027-launcher-arrangement.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Capture session performance into ordinary arrangement operations and actual recorded assets. Done when launch, follow and stop times export sample-accurately, MIDI and audio stay editable, one undo removes the captured arrangement without deleting sources, and save, reopen and recovery preserve the performance.

Journey: J1 (MS-2); infrastructure preserves every passing journey.

## Numbered checkpoints
1. Audit the arrangement operations and the take-to-clip path. Record touched symbols and the undo boundary. Done when recorded in the report.
2. Implement capture as arrangement operations with fixtures for sample-accurate export, editability and one-step undo that keeps sources. Done when fixture output is quoted.
3. Save, reopen and recovery checks; build:native, test-native, test-rt. Commit `1.8.7 music: M87-launcher-arrangement ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Undo never deletes source recordings.
- Tests never read planning/ files.
