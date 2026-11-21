# Task: 1.8.7 slice B - granular voice (M87-granular)

Status: queued
Model: sonnet
Id: M87-granular
Release: 1.8.7
Lane: A
Size: small
Depends: M87-fm
Owns: src/shared/music/, src/shared/audioProtocol.ts, native/audio-service/src/PolySynth.h, native/audio-service/src/SourceHost.h, native/audio-service/src/Main.cpp, test/, docs/, src/main/ existing protected audio source adapter
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the granular fixture and missing-media tests; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), report with test output, screenshot paths

Preservation: MS-3, MS-12. Binding acceptance: planning/roadmap/drafts/1.8.7/508021-granular.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Add a granular voice that uses the existing sampler and media resolver and protected stream access, with bounded grains and voices and seeded scheduling. Done when grain position, duration and pitch fixtures pass, seek, reopen, offline and missing-media tests pass, and no protected plaintext staging or shared-cache write occurs.

Journey: J1 (MS-3, MS-12); infrastructure preserves every passing journey.

## Numbered checkpoints
1. Audit the sampler and media resolver paths and the protected stream adapter. Record touched symbols, the grain cap, the seed rule and missing-media behaviour. Done when recorded in the report; if the audit shows the work exceeds 3h, split it before implementation and queue the remainder just after this file.
2. Implement the bounded grain voice with seeded scheduling and fixtures for grain position, duration, pitch, seek, reopen and missing media. Done when the fixture tests pass with output quoted.
3. Protected-path check (no plaintext staging, no shared cache), build:native, test-native, test-rt, help section and real harness screenshot. Commit `1.8.7 music: M87-granular ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Protected media never touches disk unencrypted nor the shared cache; unsupported protected extraction refuses.
- Real-time callback never allocates, locks, or waits on IPC, disk or renderer.
- Tests never read planning/ files.
