# R13-transport

Agent: claude-opus
Result: done

## What / why
AV transport contract with audio as the master clock, and drift correction for the follower (video). Both are pure shared modules on top of the existing `timebase.ts` / `audioProtocol.ts` (no second conversion surface, no format change, no native change: the service already is master and reports position; RT path untouched, so no soak).

Touched modules: `src/shared/music/transportContract.ts` (new), `src/shared/music/transportDrift.ts` (new), `src/shared/music/timebase.ts` (one comment), `docs/spec/2026-11-04-timing-model.md` (sections 2a, 2b), tests `test/transportContract.test.ts`, `test/transportDrift.test.ts`, fixtures `test/fixtures/transportDrift.json`.

## Checkpoints
1. Contract + sample/beat/frame conversions (commit 92b109b21): `samplesToBeats`/`beatsToSamples`, `framesToBeats`/`beatsToFrames`, `positionAt` (sample -> sample, beats, bbt, frame, timecode), `masterPosition` (latest report -> position now; rate mismatch throws). Tests: beats round trip within half a sample (all 6 sample rates, flat + ramped maps), frame -> beats -> frame identity (6 rates x 8 fps x 3 offsets), 10 h at 29.97 exact with DF timecode `10:00:00;00`, tempo change never moves a frame.
2. Drift correction + help text: `correctDrift` + `DEFAULT_DRIFT_POLICY` (hold <= 10 ms engage, slew to 2 ms release, rate 1 - drift/(sr*0.5 s) clamped +-5 %, seek >= 80 ms = RESEEK_THRESHOLD_SAMPLES, stale report > 250 ms holds, stopped master seeks). Fixtures quote tolerances and measured values (EBU R37 +40/-60 ms as reference):

| Case | Tolerance | Measured |
|---|---|---|
| ideal | 5 ms | 1.00 ms |
| +100 / -1000 ppm / +1 %, 0-10 ms jitter | 25 ms, 0 seeks | 4.69 / 14.68 / 3.91 ms |
| device -500 vs follower +500 ppm | 25 ms | 3.96 ms |
| 20 Hz, 0-30 ms jitter | 40 ms | 22.43 ms |
| 2 s outage +1000 ppm / +1 % | 25 / 40 ms | 3.82 / 18.06 ms |
| jump +2 s / -5 s (44.1k) | 1 seek, recover <= 100 ms | 16 / 16 ms |

Help: the user-facing paragraph is in spec 2b. The help page (`docs/help/music/timecode-sync.md`) is outside this task's Owns and the follower is not wired into the preview yet, so publishing it now would describe something users cannot see; it goes with the wiring follow-up.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/transportContract.test.ts`: tests 7, pass 7, fail 0.
- `node --import ./test/ts-hooks.mjs --test test/transportDrift.test.ts`: tests 14, pass 14, fail 0.
- `npm run typecheck`: clean.
- Full `npm test` (dot): tests 5811, pass 5801, fail 0, skipped 10.
- `npm run build`: succeeded.
- `npm run test:native` / RT soak: not run (no native or RT change).

## Decisions
- No `SyncModel.driftCorrection` type change (project format stays as is); the field remains stored-only.
- Report delivery delay not compensated (few ms, inside tolerances); documented.
- Stale reports hold at rate 1 rather than keep the last slew (extrapolation from a stale report says nothing about the follower's clock error).

## Follow-ups
- `planning/queue/3901d1-R13-transport-follower.md`: wire the preview follower behind a flag, harness check on the null device, help page + COVERAGE.
- R13-combined-mix (queue-hold) can be re-queued: its dependency is done.

## UI self-review
No UI change.
