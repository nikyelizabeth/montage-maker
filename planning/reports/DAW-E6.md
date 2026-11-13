# DAW-E6 report: plugin delay compensation (engine + service), session 1

Agent: claude-opus
Result: partial (engine + service PDC done and tested; offline parity with a latent stub plugin, CPU/memory/underrun metrics and the diagnostics display split into follow-ups)

## Journey status
Music Studio mixing journey: no stage regressed. Live playback with a hosted plugin (or a built-in limiter) is now time-aligned across tracks, buses, sends and returns (was: the plugin track late by its slot latency, design section 14 "known limit until DAW-E6").

## What and why
- `native/audio-service/src/Pdc.h` (new): control-thread planner. Arrival A(t) = max over senders of out(s); out(t) = A(t) + L(t). Each send / bus output / master output gets delay A(target) - out(sender) (master: M - out), own sources of a bus get A(t). Covers sends, aux returns and group buses (ME-3). Clamp at 65536 samples (`limited`). `DelayRing`: stereo history, O(1) clear (stale history masked, never played).
- `RtEngine.h`: Track/SendTap/InEdge carry delays and per-track rings (src/pre/post taps, allocated only when a delay is needed). The routed path writes the rings and reads delayed edges (`addEdge`) in both the serial push and the parallel pull (MC2), and the delayed master term. A track that needs a delay is forced onto the routed path; graphs without latency keep their bit-exact plain paths (test:rt, test:mc unchanged). Rings are owned per track id by the Controller and shared by consecutive graphs, so a graph swap keeps the delayed history (no gap). Locate / start clears history, loop wrap keeps it. Latency L(t) = built-in look-ahead on the track chain (limiter) + `Controller::setPluginLatency`. A latency change (insert type change, plugin latency) re-publishes the last graph (128-sample crossfade = the safe boundary). No allocation in render (checked).
- `PluginHostSupervisor.h`: `SlotRunner::latencyNow()` (handoff/adapter + the plugin's reported latency; bypass keeps it, ME-3).
- `Main.cpp`: `PluginSlots::syncLatency()` each tick sums published slots per track into the Controller (re-plan only on change). Protocol 17 `getPdc` -> `{ totalSamples, limited, replans, tracks: [{ track, latencySamples }] }` (graph ids and numbers only: no paths, no plugin names, no titles).
- `src/shared/audioProtocol.ts`: PROTOCOL_VERSION 17, `PDC_PROTOCOL`, `PdcReport`, `validPdcReport`, `getPdc` in the field table.
- `test/rt_test.cpp`: fixed a pre-existing use-after-free in `testMulticoreInstruments` (a second Controller on engine e0 crossfaded out of a graph the first Controller had freed); it crashed intermittently (exit 139) once the Track layout changed. Now uses a fresh engine. Not a weakened check.

## Commits
- b3ab9f0e 1.6.11 plugins: DAW-E6 cp1+cp2 plugin delay compensation in the engine ...
- 5b6ef98a 1.6.11 plugins: DAW-E6 cp3 hosted slot latency drives live PDC ... protocol 17 getPdc
- (this commit) report, follow-up queue files, STATE

## Tests (real output)
- `npm run test:pdc` (new mm-pdc-test): planner, ring, parallel tracks sample-exact vs an equal-latency reference at 64/480/4096 blocks with zero allocations, sends/returns exact, latency change while playing (A and B land together at +500 before and after; one re-plan; unchanged latency = no re-plan) -> "all PDC tests passed".
- `npm run test:rt` -> "ALL PASSED" (workers 0/1/3). First run before the test fix: exit 139 in testMulticoreInstruments (analysed above); after the fix two clean runs.
- `npm run test:mc` -> "ALL PASS" (parallel == serial bit for bit).
- Native TS: pluginEngineNative, pluginInstrumentNative, audioEngineNative, audioRenderNative, pluginSlotService -> 31/31; pluginSlotService (+ new "DAW-E6: getPdc reports the hosted slot latency, bypass keeps it, remove clears it") + audioServiceV2 -> 32/32.
- Protocol TS: audioProtocolV2, asioDevices, pluginSlotProtocol, pluginStateProtocol -> 38/38.
- `npm run typecheck` clean; `npm run docs:map` regenerated.
- Full `npm test`: tests 4071, pass 4068, fail 0, cancelled 0.

## In-app checks
None this session (no UI yet; the display is 3560c). Long-session soak: manual (not run).

## Readiness check (track B)
Engine PDC: ready (tested). Service reporting: ready (protocol 17). Export parity with hosted latent plugins: NOT yet (offline render still uses the section-14 pre-roll; 3560b cp1). CPU/memory/underrun per plugin: not started (3560b). UI: not started (3560c).

## Deviations / decisions (Codex decision)
- Delay-based PDC (shorter paths delayed; total reported for video sync) rather than read-ahead, per the task text.
- Known limits, documented in the design doc: the dry outgoing graph of a crossfade is not compensated (128 samples); a ring that must grow starts empty once; the engine has no sidechain routing yet (future sidechain = one more edge). Record-monitor path: live input monitoring is not routed through graph tracks today, so there is no monitor edge to compensate; revisit with the C2/C3 indicator in 3560b cp2 if a monitored-input track appears.
- Follow-up file 3560b is named "...DAW-E6b2..." in the file name but its Id is DAW-E6-2 (not the existing DAW-E6b isolation modes task 3566).

## Follow-ups (queued)
- planning/queue/3560b-DAW-E6b2-offline-pdc-parity-and-plugin-metrics.md (Id DAW-E6-2): offline parity with a 512-latency stub (exact), latency change notice + recording flag, per-plugin CPU (busy stub tolerance test), memory, underruns.
- planning/queue/3560c-DAW-E6-3-latency-cpu-diagnostics-display.md: mixer strip / slot readouts, PDC total, recording toast, help, 7-theme shots.
- planning/queue/3560c1-UIREVIEW-DAW-E6-3.md.
- Original text saved: planning/roadmap/tasks/DAW-E6-original.md.
