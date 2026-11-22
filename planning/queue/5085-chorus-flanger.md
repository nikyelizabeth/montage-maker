# Task: 1.8.7 slice A - chorus and flanger in the insert chain (M87-chorus-flanger)

Status: queued
Model: sonnet
Id: M87-chorus-flanger
Release: 1.8.7
Lane: A
Size: small
Depends: M87-delay-reverb
Owns: src/shared/music/, src/shared/audioGraph.ts, src/shared/audioProtocol.ts, native/audio-service/src/Dsp.h, native/audio-service/src/RtEngine.h, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts; swept-tone chorus/flanger fixture tests added here; npm run build:native; planning/hw.ps1 test-native; npm test and npm run build once before the last commit
Output: commit sha(s), report with test output

Preservation: MS-1. Chorus and flanger already exist in src/shared/audioInserts.ts; this task extends their parameters and tests only.
Binding acceptance: planning/roadmap/drafts/1.8.7/508003-delay-reverb.md lines 26-38.

## Goal and acceptance
Add chorus/flanger to the existing insert chain (rate, depth, feedback, mix, stereo spread). Done when swept-tone modulation depth/rate and mono/stereo cancellation fixtures meet the tolerances recorded in the test; parameter extremes, live changes and bypass stay finite without RT allocation.

Journey: J1.

## Numbered checkpoints
1. Audit the existing chorus/flanger entries and their native processors; record the missing parameters with file:line. Done when the list is in the report.
2. Implement the missing parameters and the swept-tone fixtures. Done when the fixture tests pass with the tolerances in the test file.
3. Bypass/extreme/live-change test, native build and RT check, help section in docs/help/music/effects.md; commit `1.8.7 music: M87-chorus-flanger ... (Claude)`. Update STATE first.

## Manager decisions
- No RT allocation; bypass and PDC latency reported.
- Native/RT work: sonnet.
- Tests never read planning/.
