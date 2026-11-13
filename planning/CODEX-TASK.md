## STATE (updated 2026-11-12T22:00 by claude-opus)
Last commit: 6910dfdc (no task commit; waiting, 2nd time)
Done: none
Next action: run 3589b ARCH-builtin-fx-format-v2-g4 and get `Approved: yes` in planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md, then start checkpoint 1 (key input, golden bit-identity first).
Failing: none (nothing run; no code changed)
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: NATIVE-builtin-fx-dynamics-truepeak-sidechain
Release: 1.6.11
Lane: A
Size: medium
Depends: NATIVE-builtin-fx-live-and-export-wiring, ARCH-builtin-fx-format-v2-g4 (and `Approved: yes` in planning/MANAGER-DECISIONS/BUILTIN-FX-FORMAT.md)
Owns: native/audio-service/src/Dsp.h (compressor, gate, limiter sections), native/audio-service/src/Loudness.h (reuse `TruePeak` only, no behaviour change), native/audio-service/CMakeLists.txt (test target only), src/shared/audioInserts.ts (appended params, presets), assets/music/presets/inserts/, test/, docs/THIRD-PARTY-AUDIO.md
Must-not-touch: native/third_party, sidechain ROUTING between tracks (DAW-GAP-SC1/SC2), renderer UI (3589h)
Tests: typecheck; insert tests; `npm run test:native` via planning/hw.ps1 test-native (mm_dsp_test, mm_loudness_test, mm_pdc_test); full npm test + build before the last commit

## Goal
Make the existing compressor, gate and limiter good enough to mix and master with: a key (sidechain) INPUT on compressor and gate, a key filter, gate look-ahead, and a TRUE-PEAK limiter.

## Checkpoints
1. Key input (DSP side only): compressor and gate accept an optional key buffer (stereo-linked detector); params appended: key source = self / external (external is silent-safe: no key connected = self), key high-pass (20â€“500 Hz, off), detector RMS/peak (compressor). Done when: fixtures show (a) with no external key the output is bit-identical to today's compressor/gate (golden), (b) a synthetic external key impulse ducks the main signal on the exact sample, (c) key HPF 100 Hz removes ducking from a 40 Hz key tone.
2. Gate: look-ahead 0â€“10 ms (reported to PDC like the limiter), hysteresis, hold already exists. Done when: a transient behind the gate is not clipped with 2 ms look-ahead (fixture) and PDC aligns it.
3. True-peak limiter: params appended: mode sample-peak / true-peak, ceiling in dBTP. True-peak detection reuses `TruePeak` (4x oversampled, `Loudness.h:87`), look-ahead covers the oversampling filter, latency reported to PDC. Done when: a fixture of full-scale inter-sample-peak test signals (fs/4 at 45Â° phase) measured by `mm_loudness_test`'s true-peak meter never exceeds the ceiling (-1 dBTP -> <= -1.0 dBTP), and sample-peak mode is bit-identical to today's limiter.
4. Gain reduction: compressor, gate and limiter publish `grDb` (atomic, as `Dsp.h` already does for the compressor) for the MX5a strip meter and the 3589h editor. Done when: native fixture reads the expected GR for a steady -6 dB-over-threshold tone at ratio 4:1 (4.5 dB Â±0.2).
5. Presets: Vocal leveler, Drum bus glue, Bass even, Noise gate (drums), Master limiter -1 dBTP, Streaming limiter -1 dBTP. Parity offline vs RT (bit-identical) and CPU per instance at 64/128/512 frames in the report (budget: true-peak limiter <= 3% of one core at 48 kHz/128, others <= 1%).
6. THIRD-PARTY-AUDIO row (own code). Report planning/reports/NATIVE-builtin-fx-dynamics-truepeak-sidechain.md, Status: done.

## Rules
RT audio: senior-engineer reviews the key-buffer design once (sonnet). Golden/parity tests never weakened.

## Manager decisions (PLAN-DAW-built-in-effects, claude-opus 2026-11-12)
- Routing a key from another track/bus is DAW-GAP-SC1/SC2 (proposed tasks). This task builds the DSP input and the "no key = self" safe default so SC2 only has to connect buffers.
- True-peak reuses the BS.1770 meter code we already ship; no new dependency.
