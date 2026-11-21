# Task: 1.8.7 slice C - vocoder (M87-vocoder)

Status: queued
Model: sonnet
Id: M87-vocoder
Release: 1.8.7
Lane: A
Size: small
Depends: M87-harmonizer
Owns: src/shared/music/, src/shared/audioGraph.ts, src/shared/audioProtocol.ts, native/audio-service/src/Dsp.h, native/audio-service/src/RtEngine.h, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the vocoder fixture test; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), report with band-energy and latency output, screenshot paths

Preservation: MS-8. Binding acceptance: planning/roadmap/drafts/1.8.7/508039-vocoder.md lines 16-37 and 00-overview.md lines 31-41.

## Goal and acceptance
Add a vocoder with explicit carrier and modulator routes in the existing graph and no feedback by default. Done when synthetic band-energy and intelligibility-reference fixtures and latency fixtures pass, missing inputs produce safe behaviour, routing cycles are rejected, and live, offline, bypass and automation agree.

Journey: J3 (MS-8), J1 infrastructure; preserves every passing journey.

## Numbered checkpoints
1. Audit the graph routing rules in audioGraph.ts and the cycle check. Record the route model and the band layout. Done when recorded.
2. Implement the vocoder with route validation and fixtures for band energy, latency, missing input and cycles. Done when output is quoted.
3. Parity checks, build:native, test-native, test-rt, help with real screenshots. Commit `1.8.7 music: M87-vocoder ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- Route cycles are rejected at validation, never at render time.
- Real-time callback never allocates, locks, or waits on IPC, disk or renderer.
