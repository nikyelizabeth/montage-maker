# R12b-EP2-modulation-finish (original task text, saved before the split on 2026-11-15)
Id: R12b-EP2-modulation-finish · Release 1.6.12 · Lane A · Size large · Depends R12b-EP2-modulation
Owns: native/audio-service/**/modulat*, native/audio-service/test/rt_test.cpp, src/shared/**/modulat*, src/renderer/**/music/**/modulat*, test/**/modulat*, docs/help/music/modulation*, planning/app/checks/mixer-modulation*.mjs, planning/reports/R12b-EP2-modulation-finish.md

## Checkpoints
1. Plugin parameter picking: the Modulate picker lists a hosted plugin's parameters by name (the same parameter list the plugin automation lanes use), with a Base (0..100 %) control for the centre. Done when a unit test assigns a plugin parameter through the option list and test/modulationEngine shows the lane on the slot position with that parameter id.
2. Audio follower (engine side): a follower reads the source track's level in the engine (control-rate envelope, attack/release, on the audio thread with no lock, allocation or IPC wait; pre-allocated per track) and drives its targets in the same combine rule (centre + depth * response). Only this source runs in the engine; every other source keeps the control-plane fold. Done when rt_test has a follower fixture (sidechain-like duck measured in dB, block sizes 64/128/333/480 identical), test:rt passes at 0/1/3 workers, offline render = real-time render, and the dialog offers Follower.
3. Arrangement: a modulated parameter's automation lane shows the modulated curve as a read-only overlay (from the same `applyModulation` fold) with a "Modulated by <name>" chip. Done when a jsdom test renders the overlay and shots in 7 themes x 2 sizes are read.

## Manager decisions (from the parent task)
- Modulators that are functions of project time and project data fold into automation lanes on the control plane (`applyModulation`); RT thread gets no new work for them.
- Combine rule: clamp(lo, hi, centre + sum depth * response(out)); centre = lane, else own value, else assignment base.
- Log / choice built-in parameters written as hold points, 4x finer spacing.
- Point budget: 16384 per lane, 131072 total; past song end + 2 s the last value holds.
- `music.modulation` stays HELD from the automation API until the SECREVIEW passes.
