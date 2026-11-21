# Task: 1.8.7 slice B - wavetable voice (M87-wavetable)

Status: queued
Model: sonnet
Id: M87-wavetable
Release: 1.8.7
Lane: A
Size: small
Depends: M87-PQ8-B
Owns: src/shared/music/, src/shared/audioProtocol.ts, native/audio-service/src/PolySynth.h, native/audio-service/src/SourceHost.h, native/audio-service/src/Main.cpp, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the wavetable fixture test; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), report with test output, screenshot paths

Preservation: MS-3. Binding acceptance: planning/roadmap/drafts/1.8.7/508019-wavetable.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Add a bounded wavetable voice inside the existing SourceHost/PolySynth integration, using generated or licence-recorded tables. Done when pitch, envelope, polyphony and aliasing/reference metrics are fixed and met at all supported sample rates, live and offline deterministic output agrees, and preset ids and automation restore.

Journey: J1 (MS-3 is part of compose/mix); infrastructure preserves every passing journey.

## Numbered checkpoints
1. Audit PolySynth.h, SourceHost.h, Main.cpp and src/shared/music/instrumentPresets.ts. Record touched symbols, existing targeted tests, fixture inputs, numerical tolerances (cents, aliasing dB) and table licence provenance. Done when all are written in the report.
2. Implement the bounded wavetable voice with generated tables and deterministic fixtures for pitch, envelope, polyphony cap and aliasing at each supported rate. Done when the fixture tests pass with the printed output quoted.
3. Bypass/PDC/automation/offline parity, build:native, test-native, test-rt; help page docs/help/music/instruments.md (create or extend) with a real harness screenshot. Commit `1.8.7 music: M87-wavetable ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Real-time callback never allocates, locks, or waits on IPC, disk or renderer; parameters go through the typed protocol.
- No new engine or process. Tables must be generated or licence-recorded; no GPL samples or tables.
- Tests never read planning/ files.
