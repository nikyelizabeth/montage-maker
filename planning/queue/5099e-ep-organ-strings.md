# Task: 1.8.7 slice B - electric piano, organ and string presets (M87-ep-organ-strings)

Status: queued
Model: sonnet
Id: M87-ep-organ-strings
Release: 1.8.7
Lane: A
Size: small
Depends: M87-granular
Owns: src/shared/music/, src/shared/audioProtocol.ts, native/audio-service/src/PolySynth.h, native/audio-service/src/SourceHost.h, native/audio-service/src/Main.cpp, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the new preset fixture test; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), report with test output, provenance table, screenshot paths

Preservation: MS-3. Binding acceptance: planning/roadmap/drafts/1.8.7/508022-ep-organ-strings.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Provide electric piano, organ and string-ensemble presets through the existing instruments. Done when each has a stable id, a reproducible rendered score, recorded source licence and provenance, no copied third-party presets, measured CPU and voice limits, and unchanged ids for existing presets.

Journey: J1 (MS-3); infrastructure preserves every passing journey.

## Numbered checkpoints
1. Audit builtin ids in src/shared/music/instrumentPresets.ts and the existing synth engines. Record which parameter sets are reused and the provenance of each new preset. Done when the provenance table is in the report and existing ids are listed as unchanged.
2. Add the three preset families with stable ids and reproducible render fixtures; measure CPU and voice limits. Done when fixture output is quoted and the measured numbers are in the report.
3. Build:native, test-native, test-rt; docs/help/music/instruments.md section with real screenshots. Commit `1.8.7 music: M87-ep-organ-strings ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Do not claim a preset is licensed or copied without provenance recorded in docs/DEPENDENCIES.md.
- Old preset ids never change.
- Tests never read planning/ files.
