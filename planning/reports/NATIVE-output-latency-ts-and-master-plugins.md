# NATIVE-output-latency-ts-and-master-plugins (3589aab)
Agent: claude-opus
Result: done

Journey: no journey stage changes. Music Studio playback/export timing: a master limiter or a hosted plugin on the master no longer makes video sync or the export start late, and the app now receives the output latency.

## What / why
Leftovers from 3589aa: the service reported `masterSamples`/`outputSamples`, but the TS side dropped them, a master-only chain change sent no event, and hosted VST3 latency on the master was neither reported nor dropped by the export.

1. **TS (cp1)**: `src/shared/audioProtocol.ts` `PdcReport` gains optional `masterSamples`/`outputSamples`. `validPdcReport` refuses them when present but invalid. New `pdcOutputFigures()` fills in defaults for older services (master 0, output = totalSamples). `src/main/audioPdc.ts` sends both on every notice (poll and pdcChanged), and only known keys travel. Its change key includes them, so a change in outputSamples alone emits a notice. `src/shared/music/pdcDisplay.ts` `validatePdcNotice` parses them (same defaults, same bounds) into `PdcNotice`. The UI is unchanged.
2. **pdcChanged on a master chain change (cp2)**: `Main.cpp` tick now also announces when `ctl.outputLatency()` differs from the last value it announced. This covers setInsert on `@master`, a graph swap with a different master chain, and master plugin latency. None of these cause a PDC re-plan, so before this change nothing was announced.
3. **Master plugin latency (cp3)**: `RtEngine.h` `Controller::masterLatency()` = built-in master chain look-ahead + `pluginLatencyOf("@master")`, clamped. Both paths already fed that value:
   - live: `syncLatency` → handoff + plugin latency
   - offline: `addPluginLatency("@master")` → lockstep plugin latency, applied in `prime()` before `droppedFrames = outputLatency()`

   So the export drops it, and getPdc/pdcChanged report it. No change was needed in OfflineRender.h. The master is not a track, so there is no PDC re-plan and `totalSamples` keeps its meaning.

Modules touched: shared audio protocol (PdcReport only), main audioPdc, shared/music pdcDisplay (parse only), native RtEngine Controller (control thread only; nothing on the audio thread changed), native Main tick. RT safety: the audio callback is untouched. `masterLatency()` runs on the control thread and reads atomics only.

## Tests (real output)
- `npm run typecheck`: clean.
- `test/audioPdc.test.ts` + `test/pdcDisplay.test.tsx` + `test/audioProtocolV2.test.ts`: 26/26 pass. New test: reply with and without the fields, a change in outputSamples alone emits a notice, pdcChanged forwards them, a bad optional field drops the event. validatePdcNotice defaults and refusals are covered.
- `npm run build:native`: ok (twice).
- `test/native/pluginSlotService.test.ts`: 11/11 pass, including 2 new tests:
  - `3589aab: adding and removing a master limiter sends pdcChanged with outputSamples 72 then 0`: pdcChanged with master/output 72 and total 0, then 0 after removal; a graph swap with masterInserts also gives 72.
  - `3589aab: master plugin latency ... dropped by the export`: offline `preRollSamples` 512 and the first impulse on sample 1000 (same level as the reference). Live: `master stub: slot latency 1024, getPdc {"totalSamples":0,"masterSamples":1024,"outputSamples":1024,"limited":false,"replans":0,...}`, and pdcChanged sent the same figures.
- `planning/hw.ps1 test-rt` (mm-rt-test): ALL PASSED at 0/1/3 workers. testMasterLatency now also checks master plugin latency 300 → output lat+300, no re-plan, then back to lat.
- `test/native/audioRenderNative.test.ts`: 16/16 pass.
- Full `npm test`: 4304 tests, 4301 pass, 0 fail, 3 skipped.
- `npm run build`: ok. `npm run docs:map:check` was stale; I regenerated it with `npm run docs:map` (digest line only).

## Deviations
- cp3 "outputSamples = stub latency": the live slot latency includes the 2 x 256 handoff, so the live figure is 1024 = the slot's reported `latency` (512 handoff + the stub's 512). The test asserts it equals the slot's own reported latency. Offline lockstep has no handoff, and pre-roll = exactly 512.

## Follow-ups
None. The Mix view does not show outputSamples yet; no task asked for that, and the display is a UI decision for the mixer tasks.
