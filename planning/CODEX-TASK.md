## STATE (updated 2026-11-07 by Claude)
Last commit: b72e191 MX-0 cp4 (cp5 commit follows)
Done: cp5 (RtEngine.h: guardedChain per node, nodeFaults/outputFaults stats + engineStats fields, output sanitiser, optional dcBlock one-pole 2 Hz HP on, in Main.cpp, whenever not --test-hooks; Dsp.h Chain::flush; setInsert clears a fault; testBadOutputGuard; rt ALL PASSED, test:native 50/50, typecheck ok); cp1 (double accumulators; testDoubleSumming); cp2 (FTZ/DAZ; testDenormals); cp3 (testSmoothing; sends change via crossfaded setGraph, no trim param yet); cp4 (Dsp.h Chain::process: insert add fades in from wet 0, remove keeps running with last params while wet glides to 0 (St.lastP), wet==1 passes the wet signal untouched so output stays block-size independent; mute/solo already glide via gain slew; testSwitchesClickFree; rt ALL PASSED, dspEngine 1/1, test:native 50/50 before the wet==1 tweak)
Next action: cp6 null tests (inverted copy cancels, gain/pan law exact, offline == real-time; soak-rt via hw.ps1), then cp7 design note + report + full npm test/build.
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
