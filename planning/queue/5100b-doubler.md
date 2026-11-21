# Task: 1.8.7 slice C - vocal doubler (M87-doubler)

Status: queued
Model: sonnet
Id: M87-doubler
Release: 1.8.7
Lane: A
Size: small
Depends: M87-PQ8-C
Owns: src/shared/music/, src/shared/audioGraph.ts, src/shared/audioProtocol.ts, native/audio-service/src/Dsp.h, native/audio-service/src/RtEngine.h, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the doubler fixture test; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), report with fixture output, screenshot paths

Preservation: MS-8. Binding acceptance: planning/roadmap/drafts/1.8.7/508037-doubler.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Add a vocal doubler using the existing delay and modulation infrastructure. Done when mono and stereo impulse and coherence fixtures, dry/wet latency alignment, live automation and extremes, and offline parity pass with bounded buffers.

Journey: J3 (MS-8), J1 infrastructure; preserves every passing journey.

## Numbered checkpoints
1. Audit the existing delay and modulation processors in Dsp.h and the graph in audioGraph.ts. Record touched symbols, buffer bounds and tolerances. Done when recorded.
2. Implement the doubler on the existing processors with fixtures for impulse, coherence, latency alignment and extremes. Done when the fixture output is quoted.
3. Automation, bypass, PDC, offline parity; build:native, test-native, test-rt; help section with real screenshot. Commit `1.8.7 music: M87-doubler ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Real-time callback never allocates, locks, or waits on IPC, disk or renderer.
- Tests never read planning/ files.
