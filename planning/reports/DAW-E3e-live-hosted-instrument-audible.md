# DAW-E3e-live-hosted-instrument-audible

Agent: claude-opus
Result: done
Release: 1.6.11

## Journey status
Music Studio, instrument track: a chosen VST3 instrument (sandboxed by default, also Trusted) now **plays the track's notes live**; the master meter shows its level while the song plays. The built-in synth also plays live again on real devices (it was silent too, see cause 1). Crash -> "Bypassed after a crash" -> Re-enable still works. No journey stage regressed (npm test 0 fail, test:native 0 fail).

## What was wrong (two causes, both proven)
1. **Native, every live instrument on a running clock (synth, sampler, hosted plugin).** `instrumentPrepare` publishes the graph with the live sources at once; `instrumentActivate` publishes the host that sets the dispatch span. A running device (WASAPI, paced null clock) renders blocks between the two. The sources rendered against the unset span (0,0) and latched `ClockMismatch` forever, so every later `push` was refused: `routed 0`, MIDI `consumed 2 / late 0`, silent. The manual null clock never renders between prepare and activate, which is why every existing test passed. Evidence: `test/native/pluginInstrumentNative.test.ts` before the fix: manual clock = stub 0.25, synth audible; paced clock = synth and stub peak 0, routed 0, consumed 2.
2. **Main, in-app only.** A full `audio:playback:sync` while instruments play (in the harness it arrives right after Play) ran `live.stop()` + a new graph, which retires the host, and nothing re-seeded it. The transport kept running with no instrument until the next Play. Evidence (new test hook): `live { active: false, sent: 1 }`, service `instrumentStatus.state: none`, slot `ready`.

## What changed
- `native/audio-service/src/SourceHost.h`: `HostShared.spanValid` is set by the host's first `dispatch`. Until then every live source is **dormant** (silence, no state change, counted in `dormantRenders`) instead of latching. After the first span the clock lock is unchanged (a render without dispatch still latches `ClockMismatch`, test kept). Source failures record `lastFailure`; `SourceHost::pluginStats()` sums the plugin links' counters (control thread, atomics). No new process, no RT waits, no allocation (the synth test's allocation guard passes).
- `native/audio-service/src/Main.cpp` `instrumentStatus`: adds `dormantRenders`, `sourceFailure` (state name or none), and `plugin { sources, connected, blocks, silentBlocks, lateEvents, droppedEvents }`. No paths.
- `src/main/audioPlaybackIpc.ts`: a full sync while `live.active` re-seeds the host at the playhead through the existing `locateWithInstruments` (stop, host up, play atSample). If that fails the transport stays stopped and the instrument notice is shown, so playback is never silent. Fader/pan-only changes keep the D18b path (no interruption). Test hook `plugins:slot:testStatus` (test hooks only; returns live state + instrumentStatus + slot states).
- `src/preload/index.ts`: `plugins.testInstrumentStatus` (one line, test hook).
- Tests: `test/native/pluginInstrumentNative.test.ts` keeps the E3b engine test and adds two live service tests (manual clock: stub exactly 0.25 from one block after the note, float hash of the whole capture; paced clock: synth audible + stub 0.25, routed 2, sourceFailure none, link connected, blocks > 0, no drops). `native/audio-service/test/source_host_test.h`: "render without dispatch is refused" becomes: before the first span dormant (silent, Ready, counted); after the first span refused (ClockMismatch).
- Harness `planning/app/checks/daw-e3b-instrument.mjs`: `--synth` baseline mode (waits for "Audio: ready" before Play, meter-event count, device, test tone); the meter check prints the status hook on failure.
- Help `docs/help/music/plugins.md`: one line. Editing while playing restarts instruments at the playhead with a very short pause; fader/pan do not interrupt.

## Checkpoints
| cp | result | evidence |
|---|---|---|
| 1 baseline | done | `harness:instrument --synth` before the fix: Play while "Audio: starting..." was ignored (harness waits now); with audio ready the master meter stayed 0 for the synth too (39 meter events, max 0), test tone 0.0631 = meter feed OK -> not a meter problem, the live path is silent |
| 2 native repro | done | paced: routed 0, consumed 2, late 0, synth/stub peak 0; manual: fine -> cause 1. instrumentStatus counters added |
| 3 fix | done | pluginInstrumentNative 3/3 (manual exact hash, paced 0.25), test:native 97/0 fail |
| 4 in-app | done | `harness:instrument` 19/19 (sandboxed stub, master meter 0.25), `--synth` 2/2 (0.0035) |
| 5 help, full checks | done | see Tests |

## Tests (real output)
- `npm run typecheck`: ok.
- `node --test test/native/pluginInstrumentNative.test.ts`: tests 3, pass 3, fail 0.
- `test/native/audioServiceV2 + pluginSlotService + test/pluginSlotRelay`: 39 / 39 pass.
- `test/pluginSlotRelay + test/instrumentLive`: 22 / 22 pass.
- `test/polySynthNative.test.ts` (mm-synth-test incl. source_host_test.h): first full run FAILED at "render without dispatch is refused (clock lock)" (the pinned old latch); after the test update: 1/1 pass, "RT allocations=0 deallocations=0".
- `npm test` (full, spec to file): tests 3976, pass 3973, fail 0, cancelled 0, skipped 3.
- `npm run test:native`: tests 99, pass 97, fail 0, skipped 2 (real ASIO open needs MM_ASIO_OPEN; real plugins need MM_REAL_PLUGIN_TESTS).
- `npm run build`: ok. `npm run build:native`: ok. `docs:map` regenerated (MAP current).

## In-app checks (read)
- `planning/app/shots/daw-e3b-instrument-ready-1366x768.png`: Plugins on Lead, MirageStubInstrument ready (480 smp), Master strip meter lit, transport meter -12.0 dB (= 0.25) at 0:04.93.
- `planning/app/shots/daw-e3e-synth-baseline-1366x768.png`: built-in synth baseline.
- Harness output: `PASS the stub instrument plays the clip (master meter > 0.05) 0.25`; `daw-e3b-instrument: 19/19 passed`. The slot was the sandboxed default (scan found it without Scan as Trusted); Trusted is covered by the native tests.

## Decisions (Codex decision)
- Fix the native cause in the shared `HostShared`/sources rather than only `PluginInstrumentSource`: the same latch silenced the built-in synth and sampler live on every real device; fixing only the plugin would leave live MIDI playback broken. Safest option inside the existing design (no new process, no RT waits).
- Re-seed after a sync with the existing locate path (stop -> host -> play atSample) instead of keeping the old host across a new graph: the service retires the host on setGraph by design (sources belong to the graph). The cost is a very short pause on edits while playing, documented in help.
- The synth baseline threshold is 0.001: the default built-in voice peaks ~0.004 on the master (offline render tests also only assert > 0.001).

## Deviations
- Outside Owns: `SourceHost.h` HostShared + LiveSynthSource/LiveSamplerSource render gate (same root cause), `native/audio-service/test/source_host_test.h` (pinned the old latch), `src/preload/index.ts` (one test-hook line). Built-in instruments' DSP is untouched (only the clock/dormant gate before DSP).
- **Commit 8d5adabc mistake (Manager: review).** I used `git commit -am` to commit the restored test file, and it also committed the many planning files that were already dirty when the session started (the runner's/manager's planning state: 688 files, including deletions of queue/queue-b files that had already been moved). The working tree is unchanged and nothing is lost (every file is in history). My `git reset HEAD~1` to split it was refused by the permission system, so I left it as is. If the manager wants it undone: `git reset HEAD~1` would need to run before ec1f1e74. Or keep it, since it only records the state the working tree already had.
- `test/native/pluginInstrumentNative.test.ts` was overwritten in 59ce319a and restored in 8d5adabc (the E3b test runs again, 3/3).

## Commits
- 59ce319a cp1-3 native fix + status + new native tests
- 8d5adabc restore the E3b engine test (+ the pre-existing planning state swept in by mistake, see Deviations)
- ec1f1e74 cp4 re-seed after sync + test hook + harness 19/19
- (final) cp5 help line, source_host_test.h update, report, log, Status done

## Follow-ups
None required for the task. Not done / for later: the default built-in synth voice is quiet (~-48 dBFS peak on the master at velocity 96-100). That is a sound-design question, not this task, so it is not queued.
