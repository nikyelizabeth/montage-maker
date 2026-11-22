# Task: 1.8.7 slice A - instrument racks data model (M87-racks-model)

Status: queued
Model: sonnet
Id: M87-racks-model
Release: 1.8.7
Lane: A
Size: small
Depends: M87-transient-imager-lofi
Owns: src/shared/music/, src/shared/audioProtocol.ts, native/audio-service/src/PolySynth.h, native/audio-service/src/SourceHost.h, native/audio-service/src/Main.cpp, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts; rack model round-trip and refusal tests added here; npm run build:native; npm test and npm run build once before the last commit
Output: commit sha(s), report with test output

Preservation: MS-6 (layers, key/velocity zones, macros).
Binding acceptance: planning/roadmap/drafts/1.8.7/508003-delay-reverb.md lines 26-38.

## Goal and acceptance
Extend the EXISTING instrument graph in src/shared/music/model.ts for layers, key/velocity zones and macros, with versioned operations (undo-able). No new engine. Done when boundary notes at overlapping and exclusive zones and macro mappings round-trip, unknown ids survive, and invalid, cyclic or range-excess racks are refused. If the protocol or architecture change exceeds existing contracts, write the design first and stop for manager review.

Journey: J1.

## Numbered checkpoints
1. Audit model.ts and audioProtocol.ts for existing track/instrument/zone types; record what is reused. Done when the reuse list is in the report.
2. Add the rack model types, versioned operations and validation (cycles, zone ranges, max layers). Done when the round-trip, unknown-id and refusal tests pass.
3. Native protocol message stub only if needed for checkpoint 4 of the runtime task; commit `1.8.7 music: M87-racks-model ... (Claude)`. Update STATE first.

## Manager decisions
- Validation order and security tests in musicModel.test.ts stay unchanged.
- Never remove unknown fields.
- Tests never read planning/.
