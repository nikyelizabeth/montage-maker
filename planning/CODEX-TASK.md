## STATE (updated 2026-11-07 by Claude)
Last commit: 8ba67bd MX-0 cp2 denormal protection (cp3 commit follows)
Done: cp1 (double accumulators; testDoubleSumming); cp2 (FTZ/DAZ; testDenormals); cp3 (testSmoothing in rt_test.cpp: gain/pan/master step ramps bounded by 1/256 slew, send-level change bounded by the 128-sample swap crossfade; rt ALL PASSED). Decision: sends are graph-immutable (changed via crossfaded setGraph) and there is no trim parameter yet, so no new engine code; add live send/trim slots only when MX-1 needs them.
Next action: cp4 click-free mute/solo/bypass/insert add-remove (check how mute/solo apply in mixGraph; add discontinuity-detector test), then cp5-cp7.
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: MX-0
Release: 1.6.8
Lane: A
Size: medium
Depends: none
Owns: native/audio-service (graph/mix/DSP), src/shared (audio protocol if needed), test/, docs/spec
Must-not-touch: native/third_party

## Goal
ME-1 in planning/roadmap/ADDENDUM-MIX-ENGINE-2026-11-07.txt: mix engine foundations before the mixer strip (MX-1).

## Checkpoints
1. 64-bit summing on buses/master (double accumulators), float headroom, no internal clipping. Done when: native test sums 64 full-scale tracks without internal clip and matches a double-precision reference.
2. Denormal protection on all audio threads (FTZ/DAZ) and guards in DSP loops. Done when: a reverb/filter tail fixture shows no CPU spike (timing test) and output identical.
3. Parameter smoothing for gain/pan/send/trim (no zipper). Done when: test of a step change shows a bounded ramp with no discontinuity above threshold.
4. Click-free mute/solo/bypass/insert add-remove. Done when: discontinuity detector finds no clicks across all switches in a fixture.
5. Bad-output guard (NaN/Inf/extreme) per node -> mute node + notice; DC offset protection on outputs. Done when: injected NaN node is muted and outputs stay finite; DC fixture removed.
6. Null tests: inverted copy cancels within tolerance; gain/pan law exact; offline render == real-time render. Done when: all pass; real-time soak via hw.ps1 soak-rt clean.
7. Short design note docs/spec/<date>-mix-engine-foundations.md; report planning/reports/MX-0.md, Status: done.

## Tests
hw.ps1 test-native, focused tests, npm run typecheck; full npm test once before the last commit. Real-time code never allocates or locks on the audio thread.
