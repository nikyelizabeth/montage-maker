## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) 1.6.11 plugins: DAW-E3b cp1 stub instrument VST3
Done: cp1 (stub instrument MirageStubInstrument.vst3, host test: lockstep sample-exact, cap 6->4 dropped 2 counted, offset clamp, real time 299/299 exact one block latency, crash -> silence + restart; host sends all-notes-off after skipped blocks)
Next action: cp2 - PluginInstrumentSource (SourceHost.h, HostedSource with mailbox -> MidiEvt, send at block start = 1 block latency, stereo via a MonoSource stereo hook in RtEngine.h) + native test in plugin_engine_test.cpp
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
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
