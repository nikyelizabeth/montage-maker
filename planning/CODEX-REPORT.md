See planning/reports/NATIVE-builtin-fx-parametric-eq.md

Journey status: no journey change. The parametric EQ plays and exports through every existing path. It is kept out of the insert menu until its editor lands (3589h). Existing chains are unchanged, bit for bit.

Agent: claude-opus
Result: done. New built-in insert `parametricEq` (native id 9):
- 6 bands (off/bell/low shelf/high shelf/notch), HP/LP (off or 6–48 dB/oct) and output gain: 29 params within the new 32.
- Protocol 23, checked per field.
- 6 factory presets (preset file version 2).
- Backup before the first save that grows the chain format.
- Licence row added.

Tests:
- Typecheck clean.
- Insert, compat and preset tests 27/27.
- mm-dsp-test ALL PASSED. Covers the analytic bell within ±0.1 dB, HP24 -24 dB at one octave below, bit-exact off/defaults, 64–4096 block identity, click-free glides and switches, and no allocation. The old-chain hash `daa8d99c964ce2c3` is unchanged.
- Service live-vs-export parity 2/2.
- test:native 111 pass / 0 fail / 2 skipped.
- Full npm test 4480 tests, 4476 pass, 1 fail, 3 skipped. The failure was the rtEngine 50 s timeout under load; it passed alone on rerun in 36.6 s.
- Build ok, MAP current.

CPU 0.50 % of one core at 48 kHz / 128 frames (budget 1.5 %). senior-engineer review: no blockers; recommendations applied.
