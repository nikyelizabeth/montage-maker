# CODEX-REPORT: R12b-meter-scopes-MT2

Agent: claude-opus | Result: partial (remainder queued as planning/queue/3711ab-R12b-meter-prefader-signal.md) | Journey status: no journey stage regressed; Music mixing gains meter options and master scopes (display only). Video-only never starts the audio service (new `audio:loudnessTap` only switches a ready engine).

cp1 done: off-RT mastering scopes (`native/audio-service/src/MeterScopes.h`: correlation, balance, L/R + M/S RMS for K-meters, VU, peaks, 31 1/3-octave bands, goniometer) from the MT1 tap, carried as `loudness.scopes` (protocol 11). `npm run test:scopes` ALL PASSED within tolerances at 44.1/48/96/192 kHz, 0 allocations after prepare, 0.42 % of a core. Audio thread unchanged.
cp2 partial: Mixer › Tools › Meters (type Peak+RMS/Peak/RMS/VU/K-20/14/12, fall, hold; pre-fader disabled "Not ready"), Mastering › Scopes UI, help page docs/help/music/meters.md + shots, COVERAGE; harness planning/app/checks/meter-scopes-mt2.mjs 11/11. Not done: engine pre-fader meter (RT change + soak), live-signal harness shots, Ctrl K entries → 3711ab.

Details, fixture table, test output and decisions: planning/reports/R12b-meter-scopes-MT2.md.
