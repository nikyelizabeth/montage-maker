## STATE (updated 2026-11-13T10:30 by claude-opus)
Last commit: (this commit) 1.6.11 audio: NATIVE-builtin-fx-parametric-eq cp1-5
Done: cp1 DSP (BuiltinEq.h, fixtures a/b/c), cp2 params (29, steps, automatable, protocol 23), cp3 6 presets, cp4 parity + CPU (0.50 % @48k/128), cp5 licence row + report
Next action: none (Status: done). Editor/menu/help = 3589h; automation by key = 3589g.
Failing: none (rtEngine.test.ts load-sensitive 50 s wrapper timeout once in full suite; passes alone 36.6 s)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: NATIVE-builtin-fx-parametric-eq
Release: 1.6.11
Lane: A
Size: medium
Depends: NATIVE-builtin-fx-live-and-export-wiring, ARCH-builtin-fx-format-v2-g4 (and `Approved: yes` in planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md)
Owns: native/audio-service/src/Dsp.h (EQ section + new type), native/audio-service/src/BuiltinEq.h (new, optional), native/audio-service/CMakeLists.txt (test target only), src/shared/audioInserts.ts (new type table, factory presets), assets/music/presets/inserts/ (new EQ presets), test/, docs/THIRD-PARTY-AUDIO.md (own-code row)
Must-not-touch: native/third_party, renderer UI (3589h), existing `eq` type behaviour (must stay bit-identical)
Tests: typecheck; insert tests; `npm run test:native` via planning/hw.ps1 test-native (mm_dsp_test + new EQ fixtures); full npm test + build before the last commit

## Goal
A real parametric EQ for mixing without plugins: new insert type `parametricEq` with 8 bands (each: on/off, shape bell / low shelf / high shelf / notch, frequency, gain, Q) plus high-pass and low-pass (6/12/18/24/36/48 dB/oct, on/off) and output gain. The existing 4-band `eq` type stays as it is (old projects keep their sound).

## Checkpoints
1. DSP: RBJ-cookbook biquads (public-domain formulas, own code) in double precision, coefficients recomputed off the hot path or with per-block smoothing (no zipper noise when a band moves; a parameter jump ramps over <= 20 ms). No allocations, locks or logging in the callback; denormals flushed (reuse `ScopedNoDenormals`). Done when: native fixtures show (a) bell +6 dB @1 kHz Q1 within Â±0.1 dB of the analytic response at 10 test frequencies, (b) HP 24 dB/oct is -24 Â±0.5 dB one octave below cutoff, (c) all bands off = bit-identical passthrough.
2. Parameters: table appended per the approved format note (stable keys, ranges, defaults), every parameter automatable (uses the 3589g addressing if landed, else the table marks them automatable for 3589g). Done when: `insertProblem` accepts valid chains and refuses out-of-range values for the new type.
3. Presets: at least 6 factory presets (Vocal presence, Kick tighten, Bass clean-up, Air, Low-cut 80 Hz, Telephone). Done when: presets load and reopen identical.
4. Parity + budget: offline vs real-time null test (bit-identical) and CPU per instance at 44.1/48 kHz, 64/128/512 frames, all 8 bands on, recorded in the report. Budget: <= 1.5% of one core per stereo instance at 48 kHz / 128 frames on this PC (report the measured number; over budget = optimise or explain).
5. Licence: docs/THIRD-PARTY-AUDIO.md row "Built-in parametric EQ: own code, RBJ cookbook formulas (public domain)". Report planning/reports/NATIVE-builtin-fx-parametric-eq.md, Status: done.

## Rules
RT audio: senior-engineer reviews the written smoothing design once (sonnet). Never weaken parity tests. The editor UI is 3589h (keep the shared parameter table the only source of labels/units).

## Manager decisions (PLAN-DAW-built-in-effects, claude-opus 2026-11-12)
- New type instead of growing `eq`, so old projects never change sound.
- 8 bands + HP/LP + output = 8*5 + 2*3 + 1 = 47 values > 32: store band on/off and shape as one packed value per band only if the format note allows it; otherwise use 6 bands (6*4 + 2*2 + 1 = 29 <= 32). Builder picks per the approved note and records it.


## Runner 2026-11-12T21:54:10: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 03:58
BUILTIN-FX-FORMAT.md is now Approved: yes (planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md, read the manager notes). Dependencies run in this order: 3499uc EQ -> ud dynamics -> ue delay/reverb/chorus -> uf saturation/utility -> ug automation+presets -> uh editors -> uh1 review -> ui editors 2 -> ui1 review -> uj QA. Proceed.
