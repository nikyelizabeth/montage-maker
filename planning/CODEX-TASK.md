## STATE (updated 2026-11-17 by claude-opus)
Last commit: (this commit) cp1 engine record tap
Done: cp1 - senior-engineer design review (go-with-changes, adopted: slot-reuse guard, flags cleared after take/refused start, latency latched at recStart, silence never on a tap source); RtEngine per-slot record taps (post-fader, preallocated, current graph only, recSilence in computeTargets), Controller::setRecordTaps/recordTapLatency/dropLostRecordTaps; RecEngine TrackConfig.tap (+ taps in process, no monitor for taps); Main protocol 39 recConfigure sources, recStart re-resolve + silence + latency latch, recStop ends silence, callback tap pointers; TS protocol 39 + recordSourceSpec + per-track compensation (recordedTakes/musicRecord small edits outside Owns: placement correctness). Tests: rec_test tap fixtures, resamplingRecord 10/10 (incl. real service), audioRecordingNative 17/17, test:rt ALL PASSED, typecheck clean.
Next action: cp2 - RecordSourcePicker per strip (shared Select, disabled reasons as tooltip), Ctrl K "Record source...", harness r12b-record-sources (master print on null device, clip added), shots mirage/light/hc 1366x768, help recording.md section, full npm test + build, report.
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: opus
Agents: claude-opus
Id: R12b-resampling-b
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-resampling
Owns: native/audio-service/src/RecEngine.h, native/audio-service/src/RtEngine.h (record tap accessors only), native/audio-service/src/Main.cpp (rec configure + callback tap only), native/audio-service/test/rec_test.cpp, src/shared/audioProtocol.ts (recConfigure source fields), src/main/audioRecording.ts, src/shared/music/recordRouting.ts, src/renderer/src/components/music/RecordInputs.tsx, src/renderer/src/components/music/RecordSourcePicker.tsx (new), test/resamplingRecord.test.ts, docs/help/music/recording.md, docs/help/COVERAGE.md, planning/app/checks/r12b-record-sources.mjs, planning/reports/R12b-resampling-b.md
Must-not-touch: stable checkout/data; runner/release scripts; other queue files; unrelated modules
Patent: none known
Tests: npm run typecheck; test/resamplingRecord.test.ts + musicRecordedTakes + loopRecordTakes; npm run test:native (rec_test, test:rt); full npm test + build before last commit; RT soak in QUIET mode for the tap

# Goal
Finish R12b-resampling: record a track output, a bus/aux return or the master onto an audio track (engine side + picker UI).
Parent R12b-resampling (report planning/reports/R12b-resampling.md) delivered: the pure model src/shared/music/recordRouting.ts
(RecordSource, checkRecordSource feedback rule, recordSourceOptions picker rows with disabled reasons, convertSamples /
startForEngine / placementAtProjectRate) and takes at a different device rate are now added (converted placement; file keeps its rate).

## Checkpoints
1. Engine record tap (senior-engineer design review first: new RT path). RtEngine publishes post-fader per-node output pointers
   for the current block (track/bus/aux, preallocated, no allocation on the RT thread) and the master mix (mixL/mixR before the
   monitor section). RecEngine::TrackConfig gains a source kind: device inputs (today) or an internal tap id; process() reads the
   tap pointers for the block like input channels. While a track records the master, its own output is excluded from the mix
   (`silenceTarget`). recConfigure carries the source per recorder track (protocol bump, old requests unchanged = inputs).
   Done when rec_test fixtures PASS: a tone on track A recorded onto track B equals A's post-fader output sample-exact; the master
   print equals an offline bounce of the same range (the recorder's own track silent); refused feedback configs never reach native.
2. Input picker UI: per recording strip a source picker (shared Select from src/renderer/src/ui) listing recordSourceOptions rows,
   disabled rows show the reason as tooltip; Ctrl K command "Record sourceâ€¦". Done when harness r12b-record-sources passes
   (record master onto a track in an empty-input null-device session, clip added), shots mirage/light/hc 1366x768, UI self-review
   in the report, help recording.md section "Recording a track, bus or the master" updated from "not available yet".

## Manager decisions
- Master print silences the target track only (not its sends' destinations); a bus the target already feeds is refused (no
  "allow feedback" option).
- Resampling of a take recorded at a different device rate stays in the decoder (FFmpeg swresample, LGPL, already in both
  profiles); no new resampler code on the RT thread.
