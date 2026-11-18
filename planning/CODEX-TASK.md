## STATE (updated 2026-11-17T21:30 by claude-opus)
Last commit: cp2 (help, COVERAGE, offline help, harness 12/12 + shots, report) - task DONE
Done: cp2 - help page + image, COVERAGE row, offline help, harness r12b-low-latency 12/12, shots mirage/light/hc, report planning/reports/R12b-low-latency-record-mode-b.md. cp1 - validatePdcNotice keeps lowLatency/liveSamples, lowLatencyLiveTracks + liveLatencyText (pdcDisplay), store/pdc setLowLatencyRecord/syncLowLatencyTracks/useLowLatency (reset on project load), RecordInputs "Low latency" toggle + "Live: x.x ms" readout, music.lowLatencyRecord registered (commands, organisation, inventory + shortcut fixtures, studioNav list, command map).
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

Status: done
Model: opus
Agents: claude-opus
Id: R12b-low-latency-record-mode-b
Release: 1.6.13
Lane: A
Size: medium
Depends: R12b-low-latency-record-mode (cp1 + main wiring, done)
Overlap-ok: yes (manager 2026-11-17 12:18; 1.6.13 priority; additive-only, never remove lane B lines)
Owns: src/renderer/**/music/RecordInputs.tsx (low-latency toggle + live latency readout only), src/renderer/src/store/pdc.ts, src/shared/music/pdcDisplay.ts, src/shared/commands.ts + src/shared/commandOrganisation.ts (one command id), src/renderer/src/store/commands.ts (unavailable reason), test/**/lowLatency*, docs/help/music/low-latency-recording.md, docs/help/COVERAGE*, offline help regeneration, planning/app/checks/r12b-low-latency*.mjs, planning/app/shots/r12b-low-latency*, planning/reports/R12b-low-latency-record-mode-b.md
Must-not-touch: stable checkout/data; runner/release scripts; native/ (engine work is done); other queue files; unrelated modules
Patent: none known (common DAW behaviour: suspend delay compensation for live tracks while recording; no specific mechanism copied)
Tests: npm run typecheck; test/lowLatencyRecord.test.ts + test/audioPdc.test.ts; full npm test + npm run build before the last commit; harness check + shots

# Goal
Make the finished engine + main wiring of low-latency record mode usable: a toggle on the recorder, the live latency readout, a Ctrl K command, help page, harness shots.

Already done (do not redo): native Pdc.h `live` plan + Controller::setLowLatency (protocol 41 `pdcLowLatency`, refused during a take, off = normal plan sample-exact); main `PdcPoller.setLowLatency` (session state, re-sent after a service restart, switched off at session end) behind IPC `audio:pdc:lowLatency`; preload `window.api.audio.playback.setLowLatency(on, tracks)`; `audio:pdc` notices carry `lowLatency` and `liveSamples`.

## Checkpoints
1. Renderer: `pdcDisplay.validatePdcNotice` keeps `lowLatency` (bool, default false) and `liveSamples` (default totalSamples); store/pdc exposes them. A "Low latency" toggle (shared Button, `selected`) in the RecordInputs recorder row, disabled while recording (the service refuses changes during a take: tooltip says so). Live tracks sent = graph ids of the target audio tracks of ARMED strips (input + internal sources); re-sent when arm/targets change and after a take ends; off sends `on: false`. Readout "Live: x.x ms" from liveSamples / sampleRate next to the latency readout. Toggle state is session-only (never saved in the project; a project switch or relaunch starts off). Done when unit tests cover the notice parsing + live-track list helper (pure function) and typecheck is clean.
2. Ctrl K `music.lowLatencyRecord` ("Low-latency recording", Tools, needs studio:music+combined) registered through the shared registry, one implementation (the toggle). Help page docs/help/music/low-latency-recording.md: what it does (armed tracks and their buses are not delayed to line up with slower plugins; their own plugin latency stays), the trade-off (while on, armed tracks play earlier than the rest of the mix by up to the reported difference; exact again when off), cannot change during a take, never saved. COVERAGE + offline help. Harness check with real shots mirage/light/hc 1366x768 (toggle off/on, live readout). UI self-review section in the report. Done when shots exist, help builds, full npm test + build pass.

## Manager decisions
- Which tracks are "live": targets of armed recorder strips. Direct software input monitoring (MonitorMix) never passes the track graph, so the mode mainly helps tracks whose live sound goes through the graph (instrument tracks, internal sources). If live MIDI instrument tracks get an explicit arm later, add their ids to the same list.
- Neutral name only ("Low-latency recording"); no product names.
