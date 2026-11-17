# R12b-resampling — report
Agent: claude-opus
Result: partial

## What and why
Goal: record from bus/track/master with licence-clean resampling when rates differ.

Delivered (checkpoint 1, model half + the rate path end to end):
- `src/shared/music/recordRouting.ts` (new, pure): `RecordSource` (input channels | track | bus/aux/folder | master),
  `checkRecordSource` (target must be an audio track; inputs 1-8 distinct channels within the device; a track cannot record
  its own output or a bus its output/sends already reach = feedback, via model `feedsReach`; master allowed with
  `silenceTarget: true`), `recordSourceOptions` (picker rows with disabled reasons), `recordSourceLabel`.
- Rates: `convertSamples` (exact BigInt rational rounding), `startForEngine` (punch/loop/playFrom project -> device samples
  when the device rate differs), `placementAtProjectRate` (take placement back to project samples; the END is converted so
  loop passes stay seamless).
- `recordedTakes.ts`: a take recorded at another device rate is no longer refused. Placement + latency compensation are worked
  out in the take's own samples, then converted; the source keeps the file's rate and duration; playback/export convert it with
  the decoder's resampler (FFmpeg swresample, LGPL, already in both build profiles; no new codec/dependency). A note says which
  rate was converted. Rates outside 8-384 kHz or mixed rates inside one input are refused with the reason (file kept).
- `musicRecord.startRecording` takes the open device rate (`RecordInputs` passes the transport report's `sampleRate`); identity
  when rates match or the rate is unknown, so the normal case is unchanged.
- Help: docs/help/music/recording.md (device rate section; track/bus/master recording marked "not available yet" with its
  rules); offline help regenerated.

Not delivered: native record sources (engine tap of track/bus/master outputs) and the input picker UI. Both need edits to
RtEngine.h / Main.cpp / audioProtocol (outside this task's Owns) and the native tap is a new RT path that needs a
senior-engineer design review first. Combined follow-up: planning/queue/3715bb-R12b-resampling-b.md.

## Decisions
- Resample in the decoder, not on the RT thread or in a new offline pass: same converter as imported files of another rate,
  no duplicate audio files, licence unchanged.
- Touched `src/renderer/src/store/musicRecord.ts` and `RecordInputs.tsx` (one call) outside the literal Owns globs: required to
  send positions in device samples; identity at matching rates.
- Caveat (honest): with a device rate different from the project, music playback is still refused by the engine
  ("clip sample rate differs from the engine rate"), so this path covers recording without playback (or onto an empty
  arrangement). Real device at a different rate: untested (no in-app check run).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/resamplingRecord.test.ts test/musicRecordedTakes.test.ts test/loopRecordTakes.test.ts`: tests 18, pass 18, fail 0.
- `test/recording.test.ts`: tests 10, pass 10, fail 0.
- `npm run typecheck`: clean.
- Full `npm test`: tests 5678, pass 5668, fail 0, skipped 10.
- `npm run build`: ok.
- Not run: test:native (native/ unchanged), harness/screenshots (no new UI), RT soak (RT path unchanged).

## UI self-review
No visible UI change (one extra argument to the Record button handler; the converted-rate note appears in the existing
rec-note output). No shots taken.

## Follow-ups
- planning/queue/3715bb-R12b-resampling-b.md (engine record tap + picker UI + harness; senior-engineer design review first).
