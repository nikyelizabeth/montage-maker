# R14xa-record-on-signal-native — report

Agent: claude-opus
Result: done
Date: 2026-11-17

## What and why
The native recorder (mm-audio-service `RecEngine`) now honours record-on-signal and record-safe, matching `findSignalTrigger` in `src/shared/music/recordSafe.ts`.

1. **Settings snapshotted off the RT thread** — `RecEngine::setRecordOnSignal(t, enabled, thresholdLinear, preRollFrames)` (control thread, refused while recording, `quiesce()` first) validates and allocates the per-track pre-roll circle. `start()` sets the per-track `waiting` flag before `recording` is published. The audio thread only compares `|x * gain|` to a linear threshold and copies frames: no locks, no allocation (the native test asserts zero allocations under the RT guard while waiting and at the trigger).
2. **Pre-roll keeps the attack** — while waiting, kept-window frames go to a bounded pre-roll circle (cap 480 000 frames = `MAX_SIGNAL_PREROLL_SAMPLES`). At the first frame whose level (after input gain, any channel) reaches the threshold, the held pre-roll is committed as the take start (`takePos = trigger − held`), then capture goes on as usual. Frames before keep-from are discarded. Keep-from floors at the first frame of the pass inside the punch window (the "0" of the TS plan): the pre-roll never reaches before punch-in or into the previous loop pass. A pass that never reaches the threshold keeps nothing. Protected takes: unchanged path (main pulls and encrypts; the service never writes audio to disk).
3. **Record-safe in the service** — `setArmed` refuses to arm while record-safe is on; turning record-safe on disarms. The `recTrack` request refuses the WHOLE request (nothing applied) when it would arm a record-safe track.
4. **IPC** — `recTrack` gains optional `recordSafe` and `recordOnSignal {enabled, thresholdDb −96..0, preRollSamples 0..480000}` (native parser + field allow-list, TS `validateRequest` via `recordOnSignalProblem`). Status tracks report `recordSafe`, `recordOnSignal`, `waitingForSignal` (optional booleans, validated). `RecordingSession.setTrack` keeps them and `resync()` sends them again after a service restart. `audio:rec:track` passes them through (validated, never coerced).
5. **Help** — docs/help/music/record-safe.md Limits now state what the service does, and truthfully that the Labs Track Inspector settings do not reach the recorder yet (renderer wiring is the follow-up); offline help regenerated.

## Decisions
- Invalid or missing settings → ordinary armed record (manager decision; `setRecordOnSignal` returns a reason and leaves the track ordinary).
- Level is compared after input gain (what is kept), on any channel of the track (TS reference is mono/mixed; for mono identical).
- No protocol version bump: additive optional fields; app and service ship together; an older service would answer "unexpected field" (fails closed, never records differently).
- Touched outside the literal `Owns:` (small, additive, record IPC only): `src/shared/audioProtocol.ts` (recTrack fields + validator + status type), `test/recEngine.test.ts` (asserts the new native sections ran), `test/native/audioRecordingNative.test.ts`, `src/shared/offlineHelpPages.generated.ts` (generated). Nothing in src/renderer.

## Files
native/audio-service/src/RecEngine.h, native/audio-service/src/Main.cpp, native/audio-service/test/rec_test.cpp, src/shared/audioProtocol.ts, src/main/audioRecording.ts, src/main/audioIpc.ts, test/recEngine.test.ts, test/native/audioRecordingNative.test.ts, docs/help/music/record-safe.md, src/shared/offlineHelpPages.generated.ts

## Tests (real output)
- `npm run typecheck`: clean.
- `npm run build:native`: ok (mm-audio-service.exe, mm-rec-test.exe rebuilt).
- `node --import ./test/ts-hooks.mjs --test test/native/audioRecordingNative.test.ts test/audioProtocolV5.test.ts test/recEngine.test.ts test/recordSafe.test.ts`: tests 29, pass 29, fail 0. Includes new native sections "record-on-signal keeps the attack with pre-roll, block 64/480/4096" (kept audio equals input bit-exact from keep-from, take at trigger − pre-roll, attack fully kept, no RT allocation) and "record-on-signal edges" (floor at 0, never-triggered keeps nothing, pre-roll 0, punch-in floor, invalid settings → ordinary record, record-safe refuse/disarm), and the new real-service test "record-safe refuses to arm in the service; record-on-signal is reported and only changes between takes".
- Full `npm test` (once, before this commit): tests 5758, pass 5748, fail 0, skipped 10.
- `npm run test:native`: tests 128, pass 126, fail 0, skipped 2.

## UI self-review
No UI changed (renderer untouched); help text only.

## Follow-ups
- `planning/queue-b/R14xab-record-on-signal-renderer-wiring.md` (lane B, Status: ready): send recordSafe/recordOnSignal with every arm from the renderer (Labs-gated), fix the help Limits bullet, optional "Waiting for signal" indicator.
- MAP regeneration left to the runner.
