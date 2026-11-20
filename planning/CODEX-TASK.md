## STATE (updated 2026-11-19 by claude-opus)
Last commit: e402e9dde NATIVE-builtin-fx-master-latency-and-heavy-pool: stale re-promotion closed, already done 2026-11-12 (cfc8b7c3c; follow-up 3589aab queued); STATE and Status done (claude-opus)
Done: stale re-promotion closed. NATIVE-output-latency-ts-and-master-plugins was finished in 270ce1a8d (ancestor of HEAD, verified with git merge-base --is-ancestor): cp1 PdcReport/audioPdc/pdcDisplay carry masterSamples + outputSamples, cp2 pdcChanged on @master chain change / graph swap, cp3 masterLatency() includes hosted @master plugin latency dropped from the export pre-roll, cp4 report planning/reports/NATIVE-output-latency-ts-and-master-plugins.md (Result: done; audioPdc+pdcDisplay+protocol 26/26, pluginSlotService 11/11, test-rt ALL PASSED, audioRenderNative 16/16, npm test 4301/4304 0 fail, build ok). Report lists no follow-ups.
Next action: none; runner picks the next queue file. Manager: delete any stale queue copy of this task so it is not re-promoted again.
Failing: none (no code changed; no tests run for this closure)
Files in progress (uncommitted): none of mine. Pre-existing dirty paths (CODEX-LOG.md, planning/app/checks/*, planning/app/shots/*, deleted ALERT-A-stray-renderer-music-folder.md, etc.) left uncommitted.

# Task

Status: done
Output: already done (270ce1a8d)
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
