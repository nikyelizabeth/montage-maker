Task: DAW-C11-recording-end-to-end · Result: partial (everything in the goal works and is tested, except clips for protected profiles, count-in/pre-roll, and real multichannel hardware)

Summary copy of planning/REPORT.md. Commit 5402b4e "1.6.6 DAW recording: DAW-C11 (partial) recording end to end: ...".

Changes: Main.cpp `recStart` window + `recPull` take boundaries + `recStatus` positions + real device opens all input channels (up to 64, hardware untested); RecEngine.h atomics for position/cycle; audioProtocol.ts window fields; recordingStore.ts take marks in the journal + `exportTakes` (per-take float WAV, refuses unfinished/protected); audioRecording.ts `start({window, playFrom, play})`, transport start/stop with the take, `stop()` returns the take files; audioIpc/preload `audio:rec:start(opts)` and test-hooks-only `audio:debugNull`/`audio:debugAdvance`; new `shared/music/recordedTakes.ts` (pure, take files to one batch command: clip per input, loop passes as a take lane) and `renderer/store/musicRecord.ts`; RecordInputs uses the project's punch/loop and adds the clips on Stop; docs paragraph.

Checks: typecheck clean; native recording 13/13; recordingStore 8/8; musicRecordedTakes 5/5; `npm run test:native` 39/39; `npm run build` ok; full `npm test` 2136 tests, 2133 pass, 2 fail, 1 skipped. The 2 failures are not from this task: `detachedParity.test.ts:20` (C10 registered `arrangement` in PANELS) and `owners.test.ts:60` (C9 put `stopRecordingSafely('lock')` first in `beforeLock`); test expectations need updating.

Deviations: protected profiles get no clips (capture stays encrypted and recoverable); count-in and pre-roll bars not offered; recorder/transport aligned within one block, no latency compensation; device rate must equal the project rate; clips are absolute-anchored; a crash loses take boundaries (recovered take is one WAV); multichannel hardware untested; HANDOFF/CHECKLIST not updated.

In-app: `c11-forcequit.mjs` 9/9 (3 s recorded, app force-killed mid-take, banner "3.0 s saved", Keep gives a bit-exact 144000-frame WAV; shots `planning/app/shots/c11-1..4`), `c11-record.mjs` 6/6 (Record/Stop makes two 96000-sample clips, one Ctrl+Z removes both; shots `c11-5`, `c11-6`).

Manual checks needed: real input hardware (stereo and more than 2 channels) for timing against the playhead; punch and loop by hand on a real device.
