## STATE (updated 2026-11-20T22:05 by claude-opus)
Last commit: 817c2029c 1.6.12 mix: R12b-resampling-b cp2: record source picker (+ a5b2edca6 command map row)
Done: cp1 (45728fe65), cp2 (817c2029c); re-promoted 2026-11-20 21:57, nothing left in scope
Next action: none; RT soak of the record tap is in queue-hold/R12b-resampling-tap-soak-waiting.md (needs a QUIET window)
Failing: none
Files in progress (uncommitted): none

Status: done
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

## Manager decision (2026-11-21 05:59 UTC) - overrides the RT soak step
Do NOT run any real-device / QUIET soak now (owner not present). QUIET released. Finish the code + null-device/automated tests only, then write Result: done for that part and queue `planning/queue-hold/<this-task>-device-soak-owner.md` (Status: ready, Overlap-ok: yes) for an owner-attended session. Do not create planning/QUIET again.
