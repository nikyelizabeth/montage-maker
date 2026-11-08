Task: DAW-B4-timebases-tempo-map · Result: partial (TypeScript half done; native C++ half not done)

Changes:
- `src/shared/music/timebase.ts` (new): `TempoMap` (step and linear-bpm ramp tempo events, time-signature events at bar starts, key as metadata), ticks/samples/BBT conversions, `quantize`, `locateAfterTempoChange` (musical vs absolute anchor), frames/timecode with rational fps and drop-frame, `SyncModel` (video offset, latency, `driftCorrection: 'planned'`). Validation rejects NaN/Infinity/non-positive bpm, bad denominators, out-of-range ticks, and caps events at 4096. Rounding rules are in the file header. `musicUi.ts` is unchanged on purpose (display-only, constant meter, float seconds); the header says so.
- `test/fixtures/timebase/tempo-maps.json`, `frames.json` (new): shared fixtures with hand-derived expected values (120 bpm at 48k and 44.1k, tempo change at bar 5, ramp 100 to 140 over 4 bars, 3/4 to 4/4, 29.97 DF, 59.94 DF, 23.976, other fps, 10-minute round trip every 1000th sample).
- `test/timebase.test.ts` (new): runs the fixtures plus property tests (monotonic, round trip, DF with no drift over 1 hour, absolute anchor keeps samples, musical anchor keeps bars, video frame times unaffected by tempo edits, sync offset, quantize, rejection and cap cases).
- `docs/DAW-FEATURE-MATRIX.md`: the two B4 rows are now "partial".

Commits: e8aa132 DAW 1.6.5: DAW-B4 timebases and tempo map (TypeScript model and shared fixtures; native port pending toolchain)

Checks: `npm run typecheck` clean. `test/timebase.test.ts` 19/19 and `test/musicUi.test.ts` pass. Full `npm test`: 1865 tests, 1864 pass, 0 fail (the other test is not counted as pass; I did not check whether it is a skip). `npm run build` was NOT run, because the change is pure shared logic with no UI.

Agent findings: none consulted.

Deviations / open questions:
- The native C++ port and `npm run test:native` were not done. There is no `native/` directory and no `test:native` script in this repo, and the B1a commit says the native binary is pending a toolchain. The fixtures are language-neutral, so the native test can load them later. They are the open item.
- `planning/queue/3210-DAW-B0-engine-adr.md` (the "Rules" file named in the task) is not in the repo; only `3260-...` is in `planning/queue/`. I used the task's own summary of the rules.
- The ramp is linear in bpm over ticks (documented). The round-trip tolerance is ±0 for step maps, ±1 sample for ramps (as the fixtures state).
- HANDOFF and CHECKLIST were not updated, because the step is not complete without the native half.

In-app checks: none (no UI).

Manual checks needed: none.
