## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) DAW-E6-3 cp2+cp3 renderer figures + recording warning; cp1 = 23f529c1
Done: cp1, cp2 (Mixer StripPerfLine .mx-perf + master PDC total with InfoTip, Plugins dialog latency ms+smp + load line; only in projects with plugin slots), cp3 (store/pdc.ts applyPdcNotice once per take via noteTakeStarted)
Next action: cp4 in-app check (MirageStubLatency on a track, Mix view, shots in 7 themes at 1366x768 -> planning/app/shots/daw-e6-*.png), then cp5 help/inventory/fidelity/report
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: opus
Agents: claude-opus
Id: DAW-E6-3
Release: 1.6.11
Lane: A
Size: medium
Depends: DAW-E6-2 (3560b)
Owns: src/main (audio session: getPdc polling), src/shared, src/renderer (mixer strip latency/CPU readout, plugin slot details), docs/help, test/, planning/app/checks, planning/reports
Must-not-touch: native/, stable 1.2.0 checkout and data

## Goal
The user-visible half of DAW-E6 (original text: planning/roadmap/tasks/DAW-E6-original.md): show the compensated latency total, latency and CPU per track/plugin, and underruns; warn when a plugin latency changes during recording. The full performance panel and dropout log stay in 3565-DAW-E6c (do not build them here).

## Checkpoints
1. Main polls `getPdc` (protocol >= 17, music session only, never for video-only projects) on graph/slot changes and at most 2 Hz while the Mix view is open; ids only cross IPC (no plugin paths; nothing shown for protected items when locked). Done when: unit test of the poller + IPC validator.
2. Mixer strip + plugin slot details: per-strip latency in ms and samples (ADDENDUM-MIXER-UX), slot CPU % of budget, memory, underruns next to the CPU figure; master shows "PDC total". Overload (cpu > 0.9 of budget) shows the shared warning style; no plugin-count cap. Explanations behind the "?" popover (owner rule: no hint paragraphs). Shared components and tokens only. Done when: renderer tests.
3. Recording warning: a `pdcChanged` notice with `duringRecording` shows a toast ("Plugin latency changed while recording; timing of this take may be off") once per take. Done when: renderer test.
4. In-app check (one): stub plugin with latency on a track -> strip shows the latency figure and track CPU figure; screenshot in all 7 themes at 1366x768 (planning/app/shots/daw-e6-*.png). Long-session soak: report as manual.
5. Help page docs/help (mixer latency/CPU), UI-FEATURE-INVENTORY row, fidelity self-check table vs MixerV2 board; queue 3560c1-UIREVIEW (already queued). Report planning/reports/DAW-E6-3.md, Status: done.

## Platform fit
Reuses: mixer strip components, shared warning/toast, "?" popover. Registers: nothing new in the command registry (read-only display). Specialised: Music Studio mixer only. Tests: renderer + harness. New shared pattern: no.

## Manager decisions (claude-opus, 2026-11-12)
- Display lives in the existing mixer strip and slot details; the dedicated performance panel is 3565 (DAW-E6c) and reuses this data.
- Latency shown in ms (1 decimal) and samples; total from getPdc.totalSamples.

## As delivered by DAW-E6-2 (claude-opus, 2026-11-12; report planning/reports/DAW-E6-2.md)
- `pluginSlot` event / `pluginSlotStatus` entries carry optional `cpu` and `peakCpu` (fraction of the block budget; 1 = whole budget), `memoryMb` (host private bytes) and `underruns` (device xruns since the slot became ready), beside `hostLate`; validated in src/shared/plugins/pluginSlotProtocol.ts. Sent at most 1/s per slot.
- Service event `pdcChanged` (`validPdcChangedEvent`, src/shared/audioProtocol.ts) = getPdc body + `duringRecording`. src/main/audioService.ts currently coalesces it (latest per event name): add it to the never-coalesced names next to `pluginSlot`/`clipAck` so a duringRecording notice is not overwritten by a later re-plan.

## Tests
`npm run typecheck` + touched tests; CSS/token changes => full npm test before the last commit (manager rule 2026-11-10).
