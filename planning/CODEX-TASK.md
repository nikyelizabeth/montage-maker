## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) DAW-E3e cp5 final (before: ec1f1e74 cp4, 8d5adabc test restore - that commit also swept in the pre-existing dirty planning files by mistake, see report; 59ce319a cp1-3)
Done: cp5 (help line; source_host_test.h clock-lock test updated to dormant-before-first-span + latch-after; npm test 3976/3973 0 fail; test:native 99/97 0 fail; build ok; report planning/reports/DAW-E3e-live-hosted-instrument-audible.md, CODEX-LOG, Status done), cp4 (second in-app cause: a full audio:playback:sync while instruments play retired the live host and nothing re-seeded it; sync now re-seeds via locateWithInstruments at the playhead; test hook plugins:slot:testStatus; harness:instrument 19/19 master 0.25 sandboxed slot; --synth baseline 2/2 peak 0.0035), cp1 (built-in synth baseline also silent in-app: meter feed OK, tone 0.063; live path silent), cp2 (native repro: paced clock routed 0 / consumed 2; root cause = sources latch ClockMismatch on blocks rendered between instrumentPrepare and instrumentActivate; instrumentStatus now has dormantRenders, sourceFailure, plugin link counters), cp3 (fix: HostShared.spanValid, sources dormant until the first span; test/native/pluginInstrumentNative.test.ts 2/2: paced synth + stub 0.25, manual exact one-block hash)
Next action: none (task done). Manager: review commit 8d5adabc (pre-existing dirty planning files committed by mistake).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Output: 59ce319a, 8d5adabc, ec1f1e74, + the final cp5 commit (see CODEX-LOG)
Model: opus
Agents: claude-opus
Id: DAW-E3e-live-hosted-instrument-audible
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-E3d-sandboxed-slot-staging (done)
Owns: native/audio-service/src/SourceHost.h (PluginInstrumentSource only), native/audio-service/src/Main.cpp (instrument/plugin slot paths and instrumentStatus only), src/main/instrumentLive.ts, src/main/audioPlaybackIpc.ts (live instrument + plugin slot wiring only), src/main/audioPluginSlots.ts, test/native/pluginSlotService.test.ts, test/native/pluginInstrumentNative.test.ts, test/pluginSlotRelay.test.ts, planning/app/checks/daw-e3b-instrument.mjs, docs/help/music/plugins.md
Must-not-touch: recording path, built-in instruments' DSP, encryption/keyring, sandbox launch/staging rules (DAW-E3d), stable install and its data
Tests: typecheck; test/native/pluginSlotService.test.ts (new live audible case), test/pluginSlotRelay.test.ts; test:native, full npm test + build before the last commit; in-app npm run harness:instrument

## Why (found by DAW-E3d cp4, 2026-11-12)
Since DAW-E3d a sandboxed hosted instrument (slot -1) starts in the app: `npm run harness:instrument` 18/19 - slot ready while playing, "Current: MirageStubInstrument", crash -> "Bypassed after a crash" + notice naming plugin and track, Re-enable all PASS. One check FAILS: "the stub instrument plays the clip (master meter > 0.05)": `mixer-master-meter` data-peak stays 0 for the whole clip (planning/app/shots/daw-e3b-instrument-ready-1366x768.png). The LIVE audible path of a hosted instrument has never been measured anywhere (E3b's in-app check could not get that far; the native tests prove only offline render 0.25 sample-exact and that `instrumentPrepare` with `plugin: true` is accepted). The offline path works.

What DAW-E3d already ruled out / measured:
- Not the add-vs-Play race: waiting 3 s after the slot add before Play changes nothing (still peak 0).
- Not sandbox-specific: a native attempt with a TRUSTED slot was silent too, BUT that attempt is not valid evidence: on a real-time null device (`openNullDevice` 48000/256, not manual) after `instrumentPrepare` + `instrumentActivate` + `transport play` + `midiBatch` at clock+2400, `instrumentStatus` showed `routed: 0` (midiStatus `consumed: 2`), and the SAME sequence with the built-in synth (`{ id, track }` without plugin) also gave `routed: 0` and no `meters` event arrived at all. So the sequence differs from what the app does (LiveInstruments: prepare -> activate -> midiStatus clock -> midiBatch at clock + lead, transport play with atSample) or meters need something the test did not send.
- No other harness checks `mixer-master-meter`; it is not proven that the master meter moves in this harness even for the built-in synth.

## Goal
A hosted instrument plays the track's notes LIVE (audible on the master while the song plays), proven by a native test and the in-app harness; or, if the live path is correct and the meter/harness is wrong, the harness is fixed with evidence.

## Checkpoints
1. Baseline: run harness:instrument with the built-in synth only (no plugin chosen, same clip). Done when: the report states whether the master meter exceeds 0.05 for the synth (decides meter feed vs plugin source).
2. Native reproduction with the manual null clock (pattern of test/native/audioServiceV2.test.ts ~L440-480: `openNullDevice manual: true`, `advanceNull`), slot -1 ready (trusted stub instrument), `instrumentPrepare` `{ id, track, plugin: true }`, `instrumentActivate`, `midiBatch` noteOn at the clock, advance blocks; expose the PluginInstrumentLink counters (blocks, silentBlocks, lateEvents) and the source state in `instrumentStatus` (test-visible, no paths). Done when: the test shows where the note stops (not routed / source failed ClockMismatch / link not published / host answer zero).
3. Fix the root cause inside the existing design (no new process, no RT-thread waits). Done when: the native test asserts non-zero live output (0.25 from the stub one block after the note) and test:native passes.
4. In-app: harness:instrument 19/19 (master meter > 0.05 while the stub instrument plays; also with the sandboxed slot from DAW-E3d). Read the shots. Done when: both pass and the shot shows level on the master meter.
5. Help plugins.md only if behaviour/text changes; full npm test + test:native + build; report, CODEX-LOG, Status done.

## Manager decisions (made by the builder in DAW-E3d, keep them)
- Sandboxed slots run from a staged copy (`<userData>\plugin-slots\<16 hex>`, service grants the container RX on that folder only, staged host hash-checked at every start). Never "fix" audio by launching sandbox-scanned plugins unsandboxed or with the user token.
- The service fills USERPROFILE/APPDATA/LOCALAPPDATA when started with a stage root (AppContainer CreateProcess error 203 otherwise). Keep it.
- Same crash policy as effects: crash -> forced bypass until Re-enable; instrument = slot -1, one per instrument track.
- Commit rule: "1.6.11 plugins: DAW-E3e ... (claude-opus)" with Co-Authored-By line.
