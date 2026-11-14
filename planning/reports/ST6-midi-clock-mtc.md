# ST6-midi-clock-mtc
Agent: Claude
Result: partial

## What
Pure sync core `src/shared/music/midiSync.ts` (no I/O, no Electron): MidiClockLeader (24 ppqn, start/stop/continue, SPP, phase-continuous tempo change), MidiClockFollower (TempoSyncBackend; trimmed-mean jitter smoothing over 24 ticks, SPP chase, stall-capped extrapolation, off by default), MTC (quarter-frame encode/decode at 24/25/29.97DF/30, forward+reverse, gap rejection, full-frame SysEx, MtcFollower lock/timeout/locate), drop-frame conversions.

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test test/midiSync.test.ts`: tests 10, pass 10, fail 0 (deterministic LCG jitter ±3 ms converges within 0.2 bpm; tempo step tracked within a window; tick loss rejected).
`npm run typecheck`: clean. `npm run docs:map` regenerated MAP.md. Full npm test not run (not the last commit of a stage).

## Not done (follow-up 3587ba-ST6a)
Wiring to the 1.6.7 MIDI port layer / native audio thread, Sync settings UI + Ctrl K, harness screenshot, 1 h drift fixture. Help page says "not yet in the app"; DAW-FEATURE-MATRIX left "planned". 23.976 deferred to ST6b.

## Notes
`test/j2kProbe.scratch.test.ts` is an untracked file that existed before this task; not committed.
