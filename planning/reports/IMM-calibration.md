# IMM-calibration report

Agent: Claude
Result: partial (model + spec done; engine + UI in follow-up `planning/queue/2350a13b-IMM-calibration-engine-ui.md`)

## What
- Checkpoint 1: audit + schema/plan in `docs/spec/immersive-calibration.md` (stereo L/R/Sub map, protocol 37, `SpeakerStage` kSpeakers=3 audited; registry layouts up to 20 speakers).
- Checkpoint 2 (model part): `src/shared/speakerCalibration.ts` — additive `SpeakerCalibration` (schema 1) for any registry layout: per-speaker out/trim/delay, `parseCalibration` (roles from registry, clamped), `validateCalibration` (duplicate outputs unless allowed, nothing played), `applyCalibrationPatch`, `delaysFromDistances`, `calibrationWire`, `cleanTestTone` (≤ -20 dBFS, ≤ 10 s), legacy stereo conversion both ways.
- Existing stereo files (`monitorSpeakers.ts`, `MonitorSpeakers.h`, protocol 37) untouched, so default stereo stays bit-identical.
- `docs/MAP.md` regenerated (`npm run docs:map`).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/speakerCalibration.test.ts test/monitorSpeakers.test.ts`: tests 14, pass 14, fail 0.
- `npm run typecheck`: clean (tsc --noEmit, no errors).
- Not run: full npm test, build, test:native, hw.ps1 (no native/UI change this commit); qaUi tests (no UI change).

## Not done (follow-up 2350a13b)
Protocol `monitorCalibration`, native N-speaker stage + test tone, Speaker setup UI + Ctrl K, native/RT tests, full suite. No harness shots (no UI change; harness paused anyway if NO-APP-HARNESS exists). UI usability check: n/a, no UI touched.

## Decisions
- New file instead of widening `monitorSpeakers.ts`: keeps the stereo path and its golden/identity tests byte-for-byte safe.
- No 2.1 layout in the registry, so Sub/bass management stay in the legacy map.
