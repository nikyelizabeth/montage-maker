# DAW-E6-2 report (engine/service half of DAW-E6)
Agent: claude-opus
Result: done
Release: 1.6.11 · Lane A · 2026-11-12

## Journey status
Music Studio mixing/export: no regression. Export of a project with a hosted plugin that reports latency is now time-aligned with the timeline, and live playback equals export after the reported PDC total. Plugin latency changes while playing re-plan PDC; per-plugin CPU, memory and underruns are reported to main (UI display is 3560c).

## What and why
| cp | What | Commit |
|---|---|---|
| 1 | Offline parity. `OfflineRender::addPluginLatency` (lockstep = the plugin's own reported latency; `renderPull` calls it per attached slot, effect and instrument). Before the first delivered frame the latency goes through the same PDC planner as live with a **cut** graph swap (`Controller::setGraph(..., cut)` / `setPluginLatency(..., cut)`: no crossfade, nothing rendered yet), then the PDC total is rendered and dropped (`preRollFrames`). Replaces the "pre-roll the chain" plan of design section 14. New test-only VST3s from one source `test/host_stub_latency.cpp`: `MirageStubLatency` (512-sample delay reporting 512), `MirageStubLatencySwitch` (512 -> 256 after 48000 samples), `MirageStubBusy` (1000 us busy-wait per block). | 333a42ab |
| 2 | Latency change while running. Host re-publishes `getLatencySamples()` into the region header each control-loop pass; SlotRunner re-reads it per ~100 ms poll; `syncLatency` re-plans. New service event `pdcChanged` = `getPdc` body + `duringRecording` (announced once per re-plan; `pdcJson` shared with `getPdc`). `validPdcChangedEvent` + event name in `src/shared/audioProtocol.ts`. | 13444c64 |
| 3 | Per-plugin CPU. `mmph::CpuMeter` in the host times each block against `frames / rate`; lock-free `cpuLast/cpuAvg/cpuPeak` (thousandths of the budget) in the region header (handoff `kVersion` 1 -> 2); runner takes avg + peak; `pluginSlot` 1/s counters event carries `cpu`, `peakCpu`; strict validator accepts them as optional 0..1000. | 8b2aea69 |
| 4 | Memory + underruns. `memoryMb` = host process private bytes (GetProcessMemoryInfo `PrivateUsage`, MiB, rounded up); `underruns` = device xruns since the slot became ready (baseline at ready/restarted), beside `hostLate`; on the counters event and `pluginSlotStatus`; validator: optional whole numbers. | 3b5a089e |
| 5 | Full checks + this report. | (report commit) |

Touched modules: native/audio-service/src (RtEngine.h, OfflineRender.h, Main.cpp, PluginHost.cpp, PluginHostSupervisor.h, PluginHandoff.h), native/audio-service/test (host_stub_latency.cpp new, plugin_engine_test.cpp), CMakeLists.txt, src/shared/audioProtocol.ts, src/shared/plugins/pluginSlotProtocol.ts, test/ (audioProtocolV2, pluginSlotProtocol, native/pluginEngineNative, native/pluginSlotService), docs/spec/2026-11-05-plugin-host-design.md (section 9), docs/MAP.md (regenerated each commit).

## Tests (real output)
- cp1 `mm-plugin-engine-test` PDC parity: `offline: pre-roll 512, total 512, left max diff 0, right max diff 0`; `live: slot latency 1024, total 1024`; `live vs offline after 1024: left blocks exact 375/375 (late host blocks 0), right max diff 0`; ALL PASSED.
- cp2 `pluginSlotService.test.ts` DAW-E6-2 case: a 1024 -> 768 after the switch, total holds 1024 (set by c), b 0, `pdcChanged` duringRecording false, then true while recording (removing c, total 768). Pass.
- cp3 busy stub: `cpu 0.192 peak 0.201 (expected 0.1875, band 0.15..0.45)`; rerun `cpu 0.196 peak 0.204`. Pass.
- cp4 busy stub: `memoryMb 4, underruns 0, hostLate 0`; status carries both. Pass.
- `npm run test:pdc` all PDC tests passed; `npm run test:rt` ALL PASSED (workers 0/1/3); `npm run test:mc` ALL PASS.
- `npm run typecheck` clean at every commit.
- Full `npm test`: tests 4071, pass 4068, fail 0, skipped 3.
- `npm run build`: ok. `npm run build:native`: ok.
- `npm run test:native`: tests 103, pass 101, fail 0, skipped 2 (real ASIO driver open: needs MM_ASIO_OPEN=1 + QUIET; real installed plugins: MM_REAL_PLUGIN_TESTS=1). The ASIO matrix line "ASIO4ALL v2 | CRASHED the host" is the existing informational matrix entry, not a failure.

No in-app harness check: no UI change (UI is 3560c).

## Codex decisions
- Export drops the whole PDC total (built-in look-ahead included, not only hosted plugins) so the export starts on the timeline; live keeps the delay and reports it via `getPdc`. Graphs without latency are unchanged (total 0, nothing dropped; render-vs-capture hash tests still equal).
- Offline latency is fixed at attach for the whole render (a plugin changing latency mid-render is not followed); documented in design section 9.
- `pdcChanged` re-uses the existing protocol 17 (event only, new name added to the accepted list; older mains ignore unknown events). It is announced for every re-plan, not only plugin changes.
- CPU = moving average (1/16) of per-block time over the budget, measured in the host around the whole block callback (MIDI included); peak = highest block since the previous 1/s report.
- Handoff region version bumped 1 -> 2 (header grew); host and service ship together, a mismatched host is refused at attach.

## Follow-ups / notes for 3560c (UI)
- main coalesces non-critical events (src/main/audioService.ts keeps the latest per name); `pdcChanged` should join `pluginSlot`/`clipAck` as never-coalesced so a duringRecording notice cannot be overwritten by a later re-plan (src/main is not in this task's Owns). Noted in the 3560c task file.
- Fields for the display: `pluginSlot.cpu`, `.peakCpu` (fractions of budget), `.memoryMb`, `.underruns`, `.hostLate`; `pdcChanged` / `getPdc` for the totals.

## Deviations
- The task suggested "env/param-free build variant or a second stub target": done as three compile-time variants of one new source (no env, no parameters).
- Live parity was proven at engine level (paced engine with the real host) rather than the service's manual null clock: the live hosted slot needs real-time handoff; result exact for every block.
