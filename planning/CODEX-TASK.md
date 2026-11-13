## STATE (updated 2026-11-12T22:10 by claude-opus)
Last commit: (this commit) 1.6.11 audio: NATIVE-output-latency-ts-and-master-plugins
Done: cp1, cp2, cp3, cp4
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: NATIVE-output-latency-ts-and-master-plugins
Release: 1.6.11
Lane: A
Size: small
Depends: NATIVE-builtin-fx-master-latency-and-heavy-pool
Owns: src/shared/audioProtocol.ts (PdcReport fields only), src/main/audioPdc.ts, src/shared/music/pdcDisplay.ts (parse only), native/audio-service/src/RtEngine.h (masterLatency incl. master plugins only), native/audio-service/src/OfflineRender.h (pre-roll only), native/audio-service/src/Main.cpp (pdcChanged on master chain change, getPdc fields only), native/audio-service/test/rt_test.cpp, test/native/pluginSlotService.test.ts, test/audioPdc*.test.ts
Must-not-touch: src/shared/audioInserts.ts parameter tables, src/shared/music/model.ts, renderer UI, native/third_party
Tests: typecheck; `npm run build:native`; mm-rt-test (planning/hw.ps1 test-rt); node --import ./test/ts-hooks.mjs --test test/native/pluginSlotService.test.ts test/native/audioRenderNative.test.ts; the audioPdc unit test; full npm test + build before the last commit

## Goal
Residuals of 3589aa (report planning/reports/NATIVE-builtin-fx-master-latency-and-heavy-pool.md): the service now reports `masterSamples` + `outputSamples` in getPdc/pdcChanged, but (a) the TS `PdcReport` type, its validator and audioPdc.ts drop them, (b) a master-only chain change (setInsert on `@master`, e.g. adding a master limiter) emits no pdcChanged, so a consumer never learns the new output latency, (c) hosted VST3 latency on the master is neither compensated nor dropped by the export.

## Checkpoints
1. `PdcReport` gains optional `masterSamples` / `outputSamples` (old services: absent = 0 / totalSamples); audioPdc forwards them and its change key includes them. Done when: a unit test parses a reply with and without the fields and a change in outputSamples alone emits a change.
2. Main emits pdcChanged when the master chain's look-ahead changes (setInsert on `@master`, graph swap). Done when: a native service test adds and removes a master limiter and sees pdcChanged with outputSamples 72 then 0.
3. Master hosted plugin latency: `masterLatency()` includes the live master plugin slots' latency (pluginLatencyOf("@master")); the offline render adds its lockstep master plugin latency to the dropped pre-roll. Done when: a pluginSlotService test with the latency stub on the master shows outputSamples = stub latency and the export's first impulse on the timeline sample.
4. Report planning/reports/NATIVE-output-latency-ts-and-master-plugins.md, Status: done.

## Rules
Native/RT change: never weaken parity or RT-safety tests; no allocation, lock or wait in the callback. Saved projects unchanged. Do not change the meaning of `totalSamples` (mixer PDC display).

## Manager decisions (from 3589aa, claude-opus 2026-11-12)
- Master look-ahead is compensated by dropping pre-roll in the export; live timing is unchanged and reported as `outputSamples` (= totalSamples + masterSamples).
- `totalSamples` stays the track PDC total (mixer display, existing tests); new fields are additive.
- Heavy buffers are reused after 2 blocks AND kMaxBlock + kSlewSamples frames; never freed while the engine lives. Fx resets when a delay/reverb gets a different buffer (Dsp.h guard).
