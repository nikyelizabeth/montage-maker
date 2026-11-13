See planning/reports/NATIVE-builtin-fx-dynamics-truepeak-sidechain.md

Journey status: no journey change. Existing compressor, gate and limiter inserts are bit-identical to 1.6.10, checked against a verbatim copy of its code. The new settings play and export, but are not in the insert strip until the dynamics editor lands (3589i).

Agent: claude-opus
Result: done.
- Compressor and gate: key input (self or external; no key connected = self), key high-pass (24 dB/oct, detector only).
- Compressor: RMS detector.
- Gate: look-ahead 0–10 ms (reported latency; PDC re-plans on a parameter-only change), hysteresis.
- Limiter: true-peak mode (our BS.1770 TruePeak; latency +24 frames).
- Gain-reduction meters checked.
- Appended parameters are stored in canonical short form, so files stay readable by 1.6.10 unless a new setting is used.
- 6 factory presets (version 2).

Tests:
- Typecheck clean.
- Insert, compat and preset tests 32/32.
- mm-dsp-test ALL PASSED:
  - 1.6.10 golden bit-identical.
  - The key ducks on the exact frame.
  - The key high-pass removes ducking from a 40 Hz key.
  - Look-ahead lets the transient's first frame through.
  - True peak stays ≤ -1.035 dBTP at 44.1, 48 and 96 kHz.
  - GR 4.5 ±0.2 dB.
  - No allocation.
- Service live = export 3/3.
- test:native 113 pass / 0 fail / 2 skipped.
- Full npm test 4478 pass / 0 fail / 3 skipped.
- Build ok, MAP current.

CPU at 48 kHz / 128 frames: true-peak limiter 1.06 % (budget 3 %), others ≤ 0.21 % (budget 1 %).
senior-engineer review: two blockers, both fixed (PDC re-plan on a parameter-only latency change; one latency formula everywhere).
