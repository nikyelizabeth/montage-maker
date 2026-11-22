# Task: 1.8.7 slice A - tempo-synced delay and ping-pong, reverb extensions (M87-delay-reverb)

Status: queued
Model: sonnet
Id: M87-delay-reverb
Release: 1.8.7
Lane: A
Size: small
Depends: M87-contract-audit
Owns: src/shared/music/, src/shared/audioGraph.ts, src/shared/audioProtocol.ts, native/audio-service/src/Dsp.h, native/audio-service/src/RtEngine.h, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts; the exact delay/reverb fixture tests added in checkpoint 2; npm run build:native; planning/hw.ps1 test-native; npm test and npm run build once before the last commit
Output: commit sha(s), report with test output, screenshot paths

Preservation: MS-1 (delay/echo tempo-sync and ping-pong; reverb listed in MS-1). Existing delay/reverb and the ping-pong factory preset must keep working.
Binding acceptance: planning/roadmap/drafts/1.8.7/508003-delay-reverb.md lines 26-38.

## Goal and acceptance
Extend the EXISTING algorithmic reverb and delay (no replacement): tempo sync (note values, follows tempo edits) and real ping-pong parameter (not preset-only). Done when impulse decay and stereo routing match analytic fixtures, sync across tempo edits matches, feedback stays finite and bounded, bypass/automation/PDC latency and offline-vs-live parity pass at supported sample rates.

Journey: J1.

## Numbered checkpoints
1. Audit the current Delay/Reverb parameters in Dsp.h, the insert factory in src/shared/audioInserts.ts and the preset for ping-pong. Done when the missing parameters (sync division, ping-pong flag, feedback clamp) are listed with file:line.
2. Implement the missing parameters on the existing processors, plus fixtures: impulse decay, stereo ping-pong, sync at 2 tempi and tempo edit, feedback extreme. Done when the fixture tests pass with the tolerances written in the test file.
3. Bypass/automation/PDC/offline parity test, `npm run build:native`, `planning/hw.ps1 test-native`; help page docs/help/music/effects.md (create or extend) with the delay/reverb section; commit `1.8.7 music: M87-delay-reverb ... (Claude)`. Update STATE first.

## Manager decisions
- Real-time callback never allocates or locks; parameter changes go through the existing typed protocol.
- Native work is sonnet (owner model rule). No new process or engine.
- Never read planning/ files from tests; fixtures live under test/fixtures or are generated in TEMP.
