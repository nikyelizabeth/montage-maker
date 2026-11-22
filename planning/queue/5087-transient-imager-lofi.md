# Task: 1.8.7 slice A - transient shaper, stereo imager, bitcrusher/lo-fi (M87-transient-imager-lofi)

Status: queued
Model: sonnet
Id: M87-transient-imager-lofi
Release: 1.8.7
Lane: A
Size: small
Depends: M87-phaser-autofilter
Owns: src/shared/music/, src/shared/audioGraph.ts, src/shared/audioProtocol.ts, native/audio-service/src/Dsp.h, native/audio-service/src/RtEngine.h, test/, docs/
Must-not-touch: stable checkout/data, runner/release scripts, unrelated modules, queue files except planner follow-up
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/musicModel.test.ts; transient/imager/quantizer fixtures added here; npm run build:native; planning/hw.ps1 test-native; npm test and npm run build once before the last commit
Output: commit sha(s), report with test output

Preservation: MS-1.
Binding acceptance: planning/roadmap/drafts/1.8.7/508003-delay-reverb.md lines 26-38.

## Goal and acceptance
Add transient shaper (attack/sustain), stereo imager (width, mono-compatible) and bitcrusher/lo-fi (bit depth and sample-rate reduction). Done when transient attack/sustain fixtures, mono-compatibility/phase tests, bit-depth/rate quantization reference tests and silence/extreme-parameter stability pass; all supported channel layouts and live vs offline results agree.

Journey: J1.

## Numbered checkpoints
1. Audit that none of the three exists in Dsp.h/audioInserts.ts; record the parameter list and the chosen algorithms (own code only; no third-party DSP). Done when the list is in the report.
2. Implement the three processors + fixtures (attack/sustain ratio, mono sum null, quantization error bound, silence and extremes). Done when fixture tests pass.
3. Live-vs-offline parity, bypass/PDC test, native build, help section; commit `1.8.7 music: M87-transient-imager-lofi ... (Claude)`. Update STATE first.

## Manager decisions
- Own algorithms only, no GPL DSP library; record in docs/DEPENDENCIES.md if anything is added.
- Native/RT: sonnet.
- Tests never read planning/.
