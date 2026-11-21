# Task: 1.8.7 slice C - in-key harmonizer (M87-harmonizer)

Status: queued
Model: sonnet
Id: M87-harmonizer
Release: 1.8.7
Lane: A
Size: small
Depends: M87-doubler
Owns: src/shared/music/, src/shared/audioGraph.ts, src/shared/audioProtocol.ts, native/audio-service/src/Dsp.h, native/audio-service/src/RtEngine.h, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts test/musicInstrumentPreset.test.ts plus the harmonizer fixture test; npm run build:native; planning/hw.ps1 test-native; planning/hw.ps1 test-rt; npm test and npm run build once before the last commit
Output: commit sha(s), report with cents and timing output, licence record for the pitch backend, screenshot paths

Preservation: MS-8. Binding acceptance: planning/roadmap/drafts/1.8.7/508038-harmonizer.md lines 16-37 and 00-overview.md lines 31-41 and 37-41 (licence register).

## Goal and acceptance
In-key harmonizer that follows the existing chord track and scale and uses a replaceable pitch backend. Preserve formants only where the backend supports them, and label the limits honestly. Done when known-pitch and chord-change fixtures meet the preset cents and timing tolerances, the missing-chord policy is deterministic, and bypass, PDC, automation and offline agree. An incompatible backend is deferred, never silently bundled.

Journey: J3 (MS-8), J1 infrastructure; preserves every passing journey.

## Numbered checkpoints
1. Audit the chord track, the scale model and the pitch backend options. Record licence terms of each candidate and the cents tolerance. Done when the comparison is in the report; a GPL backend is not used without owner agreement (DEFERRED-FEATURES.md row if needed).
2. Implement the harmonizer on the replaceable backend with fixtures. Done when the cents and timing output is quoted.
3. Parity checks, build:native, test-native, test-rt, help with real screenshots. Commit `1.8.7 music: M87-harmonizer ... (Claude)`. Update STATE first.

## Manager decisions
- Do not promote. Status stays queued until the runner promotes it.
- No GPL/AGPL product dependency without licensing review and owner agreement; LGPL only dynamically linked and replaceable.
- Real-time callback never allocates, locks, or waits on IPC, disk or renderer.
