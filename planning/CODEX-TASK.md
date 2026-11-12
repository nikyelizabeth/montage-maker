## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) DAW-E3b cp5 report (cp1 da75e902, cp2a f61d1d78, cp2b+cp4 ea91beec, cp3a 4a80ffab, cp3b 142d8249)
Done: cp1; cp2a; cp2b (protocol 14: slot -1 = track instrument in pluginSlot*/events, instrument track `plugin: true` in instrumentPrepare/renderOffline; PluginSlots instrument config maxMidi 1024 + link publish/unpublish; latency 1 block); cp4 (render's own instrument host via render link, bypassed -> silent + listed, no slot -> fails, host death -> "plugin failed: <track> slot -1 (no answer)"); pluginSlotService 4/4 (offline sample-exact 1000..30000), pluginInstrumentNative incl. lockstep failure, pluginSlotProtocol/audioProtocolV2/asioDevices pins 14
cp3a done: slotPlan hostedSlots maps the FIRST instrument-category pluginSlots entry of a track to slot -1 (no project format change; more instruments / master -> not-running notice), planSlot negotiates 'instrument' stereo; relay instrumentTracks(); attachSamplers (live, bounce, stems, render) sends plugin:true for those tracks (SamplerSources.plugin); pluginSlotRelay 6/6
cp3b done: PluginSlotsDialog Instrument picker (instrument tracks only; replaces the first instrument slot in place, one undo step), Instrument tag + Level slider, not-running texts; hostedSlots: instrument only on type 'instrument' tracks; slotStateText "The track is silent." for instruments; help plugins.md "Instruments on a track"; harness planning/app/checks/daw-e3b-instrument.mjs (npm run harness:instrument)
cp5 run: harness:instrument 8/14 - UI path passes; the host is refused in-app (launch-failed: sandboxed slots are not staged into a container-readable folder, pre-existing since E3c2) -> follow-up queue/3530ca-DAW-E3d-sandboxed-slot-staging.md finishes the audible check; UIREVIEW queue/3530c1 written; report planning/reports/DAW-E3b-instruments-midi.md (Result partial)
Next action: none in this task (Status done); continue in 3530ca
Failing: harness:instrument playback/crash steps (launch-failed, see 3530ca); npm test, test:native, build pass
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: DAW-E3b-instruments-midi
Release: 1.6.11
Lane: A
Size: large
Depends: DAW-E3a2-service-integration-effect-inserts (3530a), DAW-D MIDI routing (1.6.7, delivered: MidiHandoff.h / SourceHost.h)
Owns: native/audio-service/src/Main.cpp (instrument slot commands only), native/audio-service/src/RtEngine.h (instrument source hook only), native/audio-service/src/SourceHost.h, native/audio-service/src/PluginHandoff.h, native/audio-service/src/PluginHostSupervisor.h, native/audio-service/src/PluginHost.cpp, native/audio-service/test/*, native/audio-service/CMakeLists.txt, src/shared/audioProtocol.ts, src/shared/plugins/*, src/main/audio*.ts (plugin relay only), src/renderer/src/components/music/* (instrument picker only), docs/help/music/plugins.md, test/plugin*.test.ts, test/native/plugin*.test.ts
Must-not-touch: recording path, built-in instruments' DSP, stable install and its data
Tests: typecheck; the plugin test files above + a new instrument test; full npm test + npm run test:native + npm run build before the last commit
Output: da75e902, f61d1d78, ea91beec, 4a80ffab, 142d8249 (+ report commit)

## Goal
DAW-E3b: hosted VST3 instruments on instrument tracks. MIDI events are produced by the service (sequenced data + live input) with sample offsets and written into the handoff block (PluginHandoff.h already carries up to maxMidi <= 1024 events per block, excess dropped and counted; the instrument dry path is silence). The instrument renders into the track like the built-in sources.

## Checkpoints
1. Test-only stub instrument VST3 (never shipped): renders a known waveform per note-on (e.g. constant 0.25 while a note is held), so output is checkable sample-exactly against the MIDI offsets. Done when: it builds and mm-plugin-host-test hosts it (kind "i", no input bus).
2. Service: instrument slot as a track source (SourceHost), MIDI from the existing routing into HandoffClient::process(io, n, midi, count); one block latency reported for PDC (E6 consumes it). Done when: a native test proves note-on at offset k in block b -> output starts at sample k of block b+1, note-off stops it, MIDI cap counted, host kill -> silence + notice + restart.
3. Main/renderer (musicStudio): pick a scanned instrument for an instrument track (negotiateBus with category 'instrument'), crash notice, re-enable. Done when: unit tests + the UI reachable; help page updated.
4. Offline render: lockstep with MIDI; host failure fails the render visibly. Done when: test passes.
5. In-app check (test instance): stub instrument plays a clip; kill host -> notice. Screenshot. Report, CODEX-LOG line, STATE, Status done; queue the UIREVIEW (3530c1) if UI changed.

## Manager decisions (made by the builder in DAW-E3, keep them)
- Same handoff, supervisor and crash policy as effects (see 3530a Manager decisions).
- MidiEvt = { uint32 offset; uint8 data[4] } with data[3] = size 1..3; offsets clamped into the block; sysex not carried (later task if needed).
- Commit rule: "1.6.11 plugins: DAW-E3b ... (claude-opus)" with Co-Authored-By line.
