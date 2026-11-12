## STATE (updated 2026-11-12 by claude-opus)
Last commit: 5b6ef98a 1.6.11 plugins: DAW-E6 cp3 (cp1+cp2 = b3ab9f0e); wrap-up commit adds report + follow-ups. Session ended partial: remaining scope moved to queue 3560b / 3560c / 3560c1 (this task is closed).
Done: cp1 (src/Pdc.h planner + DelayRing, mm-pdc-test), cp2 (RtEngine: per-edge delays on routed path, serial + parallel, rings per track id across swaps, re-plan on latency change, Controller::setPluginLatency/pdcTotal/trackLatencies; fixed pre-existing use-after-free in rt_test testMulticoreInstruments), cp3 (PluginSlots::syncLatency -> ctl.setPluginLatency per track each tick; SlotRunner::latencyNow; protocol 17 getPdc {totalSamples, limited, replans, tracks[{track, latencySamples}]}; TS PDC_PROTOCOL/PdcReport/validPdcReport)
Next action: none in this task; runner promotes 3560b (DAW-E6-2). Its cp1 = offline parity: OfflineRender gives each track its plugin's own reported latency (lockstep has no handoff latency) so export = live alignment; stub plugin with 512 reported latency + exact two-track test; then cp5 CPU/memory/underrun metrics, cp6 diagnostics UI (Mixer) + help + shot, recording-time latency-change warning
Failing: none (test:pdc pass, test:rt ALL PASSED, test:mc ALL PASS, native TS pluginSlotService+audioServiceV2 32/32, protocol TS 38/38, typecheck ok)
Files in progress (uncommitted): none

# Task

Status: done
Output: b3ab9f0e, 5b6ef98a (Result: partial; follow-ups planning/queue/3560b, 3560c, 3560c1; report planning/reports/DAW-E6.md)
Model: opus
Agents: claude-opus
Id: DAW-E6

## Goal
Report plugin latency, CPU and memory; apply plugin delay compensation (PDC) so tracks stay aligned; expose buffer underruns. Capacity is measured, not a fixed plugin count.

## Scope
- Each plugin reports its latency in samples; the value goes through the ARCH-1 protocol v2 latency fields (not a new side channel).
- PDC: the graph delays each track/bus so that all parallel paths line up at the master, including the record-monitor path (uses the C2/C3 latency indicator from 1.6.6).
- Latency change (plugin reports new value, or user changes a plugin) re-compensates at a safe boundary without clicks; a warning if the change happens during recording.
- CPU per plugin: measured per block against the block budget; memory per plugin reported. Overload shows a warning; no hard plugin-count cap.
- Underrun counter from the audio service shown next to the plugin's CPU figure.
- Diagnostics display: latency total, CPU per track, underruns.

## Acceptance criteria (from the addendum, copied)
- "plugin scanning ... and CPU/memory/latency reporting."
- "Plugin delay compensation, predictable signal flow, CPU/buffer metrics, channel format awareness and safe clipping indication."
- Scale addendum: "plugin capacity by measured CPU, no fixed plugin count."
- Architecture addendum: "plugin delay compensation is reported through the protocol latency fields."
- Section 7: "Handle long sessions ... profiling, memory/CPU tests, buffer underrun metrics."

## Tests (deterministic fixtures)
- Two parallel tracks, one through a stub plugin with 512-sample latency, one direct: offline render has both paths sample-aligned at the master (exact).
- Latency change re-aligns; no sample shift in the untouched track.
- CPU test: a stub that burns a fixed, known cost per block reports a CPU figure within a tolerance band; no plugin-count cap is hit in the test.
- Run touched test files plus `npm run typecheck`.

## In-app checks
One check: load the stub plugin with latency; the diagnostics panel shows the latency figure and the track CPU figure. Screenshot. Long-session soak: report as manual.

## Security notes
Metrics contain no plugin file paths outside the profile and no protected titles when locked.

## Depends on
DAW-E3 (3530), ARCH-1 (3277) latency reports, DAW-C2/C3 latency indicator (3320, 3330), DAW-C8 latency report (3370).

## Rules
- Read CLAUDE.md first; docs win on conflicts. Never touch the stable 1.2.0 checkout or real user data.
- Track B: add a short "Readiness check" to the report.
- Commit rule: when the task is done, commit your work on develop with a message in the style of git log ("1.6.11 plugins: DAW-E6 ..."), after the relevant tests pass. Never leave finished work uncommitted.

ADDENDUM-MIX-ENGINE-2026-11-07 ME-3 (owner 01:44 PT): bypassed plugins keep reported latency (no timing jump); PDC covers sends, returns and sidechain paths. Add tests.
