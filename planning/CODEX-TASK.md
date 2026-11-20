## STATE (updated 2026-11-19 by claude-opus)
Last commit: 9f5c50c04 1.6.11 plugins: DAW-E6-2 cp5 wrap-up (task already complete on 2026-11-12)
Done: cp1 333a42ab6, cp2 13444c64a, cp3 8b2aea694, cp4 3b5a089e7, cp5 9f5c50c04 (report planning/reports/DAW-E6-2.md, Result: done); follow-ups 3560c/3560c1/3560c1a also landed (23f529c19..d876fa223)
Next action: none (stale re-promotion of a finished task; nothing redone)
Failing: none known (not re-run this session; no code changed)
Files in progress (uncommitted): planning/CODEX-LOG.md had a pre-existing uncommitted line from an earlier session (PQ5-linux-first-ci-run) at entry; left uncommitted with this session's line appended

# Task

Status: done
Output: 333a42ab6, 13444c64a, 8b2aea694, 3b5a089e7, 9f5c50c04
Model: opus
Agents: claude-opus
Id: DAW-E6-2
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-E6 (cp1-cp3 committed b3ab9f0e, 5b6ef98a)
Owns: native/audio-service/src (OfflineRender.h, Main.cpp, PluginHostSupervisor.h, PluginHandoff.h, PluginHost.cpp, RtEngine.h, Pdc.h), native/audio-service/test (pdc_test.cpp, plugin_engine_test.cpp, host_stub_gain.cpp), native/audio-service/CMakeLists.txt, src/shared/audioProtocol.ts, src/shared/plugins/pluginSlotProtocol.ts, test/, docs/spec/2026-11-05-plugin-host-design.md, docs/MAP.md
Must-not-touch: native/third_party, src/renderer (UI is 3560c), stable 1.2.0 checkout and data

## Goal
Finish the engine/service half of DAW-E6 (original text: planning/roadmap/tasks/DAW-E6-original.md): export uses the same PDC as live playback, per-plugin CPU and memory are measured, underruns are exposed, a latency change during recording warns.

## Already done (do not redo)
- `src/Pdc.h` planner + `DelayRing`; RtEngine routed-path PDC (serial + parallel), rings per track id across graph swaps, re-plan by graph re-publish on latency change; `Controller::setPluginLatency / refreshPdc / pdcTotal / pdcLimited / trackLatencies`. Tests `npm run test:pdc`.
- Service: `PluginSlots::syncLatency` (published slots, `SlotRunner::latencyNow`, bypass keeps latency); protocol 17 `getPdc`. Test in test/native/pluginSlotService.test.ts.

## Checkpoints
1. Offline parity. OfflineRender's private Controller gets each track's hosted plugin latency = the plugin's own reported latency only (lockstep has no handoff latency), so the offline render applies the same per-edge PDC as live; remove/replace the whole-render pre-roll (design section 14) where PDC now covers it, keeping preview = export. Done when: a stub VST3 that reports 512 samples latency and delays its output by 512 (extend host_stub_gain with an env/param-free build variant or a second stub target) on track A, track B direct: offline render has A and B sample-aligned at the master (exact), and live (null clock, manual) equals offline after the reported total latency.
2. Latency change: the stub changes its reported latency (e.g. 512 -> 256) while playing; the service re-plans; untouched track B does not shift when the total is set by another track; a `pdcChanged` notice is emitted, and while recording (recStatus active) the notice carries `duringRecording: true` (UI warns in 3560c). Done when: native test + protocol validator test.
3. Per-plugin CPU: the host measures processBlock time per block against the block budget (frames / rate) and reports it through the handoff header (lock-free counters: last, peak, average x1000); the service adds `cpu` (fraction of budget) and `peakCpu` to the pluginSlot event (rate-limited 1/s like hostLate). A stub that burns a fixed known cost per block (busy-wait N microseconds) reports a figure within a stated tolerance band; no plugin-count cap is hit. Done when: native test with the busy stub.
4. Memory per plugin: host process working set / private bytes (GetProcessMemoryInfo on the host PID) in the slot event as `memoryMb`; underrun counter: the device xrun count and the slot's `hostLate` shown side by side (`underruns` field = device xruns since the slot became ready). Done when: tests on the event schema + a live stub value > 0.
5. Full npm test + build:native + test:native once; report planning/reports/DAW-E6-2.md, Status: done.

## Manager decisions (already made by claude-opus, DAW-E6 session 2026-11-12)
- PDC is delay-based (every shorter path is delayed to the longest; total reported via getPdc for video sync), not read-ahead: matches the task text "the graph delays each track/bus".
- Compensation applies at a graph swap (128-sample crossfade from the dry outgoing graph); per-track rings are kept across swaps so delayed tracks have no gap. A ring that must grow (delay > its capacity, min 8192) starts empty once: accepted, documented.
- Locate and a fresh start clear the delayed history; a loop wrap keeps it.
- Delays above 65536 samples are clamped and reported `limited`.
- No sidechain routing exists in the engine yet; when it is added it is one more PDC edge.
- Protocol: reply fields only through new versioned requests/events (protocol 17 getPdc; new event fields need the slot event schema update in pluginSlotProtocol.ts).

## Tests
`npm run typecheck`, `npm run test:pdc`, `npm run test:rt`, `npm run test:mc`, the touched test/native files, touched protocol tests.
Commit rule: one commit per checkpoint, subject "1.6.11 plugins: DAW-E6-2 cpN ... (claude-opus)".
