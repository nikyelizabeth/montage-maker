# IMM-calibration-engine-ui

Agent: Claude
Result: done (harness paused; real-interface claims not made)

## What
N-speaker calibration wired end to end: protocol 46 `monitorCalibration` (cp1), native `CalibrationStage` with capped pink-noise burst (cp2), Speaker setup UI with layout picker, per-speaker output/trim/delay, duplicate-output warning and test tone (cp3), then cp4 validation.

## cp4 findings and fixes
- **Native startup crash (mine, cp2):** `CalibrationStage` held a 1 MiB delay ring (32 x 8192 floats) by value; `Engine` is a stack local in `run()`, so the 1 MiB default stack overflowed and the service never became ready. Every real-service test failed to start it (journey 1, audioServiceNative x7, pdc/low-latency/record tests). Fix: the ring is heap-allocated once at construction (`MonitorCalibration.h`, `Ring` holder, no audio-thread allocation).
- **Stale test:** `test/objectGraph.test.ts` asserted `OBJECT_PROTOCOL === PROTOCOL_VERSION`; protocol 46 broke it. Now asserts `OBJECT_PROTOCOL === 45` and `PROTOCOL_VERSION >= OBJECT_PROTOCOL`.

## Verification (real output)
- `npm run typecheck`: clean.
- `npm test` before fixes: 7659 tests, 6 fail (the two items above). After: `ℹ tests 7659 / pass 7647 / fail 0 / cancelled 0`.
- `node --import ./test/ts-hooks.mjs --test test/native/audioServiceNative.test.ts test/musicJourney1.test.ts test/objectGraph.test.ts`: 14 pass, 0 fail.
- UI/command gate (`qaUi`, `shortcutSnapshot`, `automation*`, `uiSecurity*`): 113 pass, 0 fail.
- `npm run build`: success. `npm run build:native`: success.
- `planning/hw.ps1 test-rt`: `ALL PASSED` at 0, 1 and 3 workers (stereo/default graph paths unchanged).
- `npm run docs:map`: regenerated docs/MAP.md.

## Not done / deferred
- Full `npm run test:native` was not rerun (exceeds the 600 s tool limit; earlier partial run showed `pluginSlotService` "kill is a test hook only" failures, not investigated, unrelated to this task as far as seen).
- Ctrl K entries for speaker setup: need a real handler that opens the panel; not faked, held.
- UI harness screenshots: harness paused (NO-APP-HARNESS). Mockup/tests only.
- Real interface (Scarlett) checks: OWNER-PRESENT only.
- Accessibility note: the Speaker setup UI uses shared components; no live focus-ring/contrast screenshot this session (harness paused).

## Follow-ups
- UIREVIEW-IMM-calibration already in queue-hold.
