# ST6a-midi-sync-engine-and-ui-wiring — report (cp1)
Agent: Claude
Result: partial

## Done (cp1: native sync input + protocol)
- `native/audio-service/src/MidiSyncInput.h` (new, JUCE-free): `isSyncMessage` (F8/FA/FB/FC, F1, F2, MTC full-frame SysEx F0 7F dev 01 01 hh mm ss ff F7) and `SyncInput`, a bounded 512-slot queue. The callback never allocates, waits or locks; overflow is counted (`dropped`).
- `MidiPortInput.h`: sync messages go to the sync queue when enabled (off by default); they are counted as timing and never start, extend or interrupt a take. Other unsupported messages (e.g. F0 01 02 F7) keep the old interrupt behaviour.
- New requests `midiSyncSet {deviceId,on}` and `midiSyncPull {deviceId}` (Main.cpp validate/dispatch + `src/shared/audioProtocol.ts`, protocol 6). Pull returns `{packets:[{data,receivedHostNs}], enabled, accepted, dropped, nowHostNs}`.
- Tests: `native/audio-service/test/midi_test.cpp` (classification, off-by-default, order, overflow counting, RT allocations=0 with the guard); `test/native/audioServiceV2.test.ts` service loopback (off by default, bytes drained in order with host timestamps, no take interruption, validators).

## Evidence
- `npm run typecheck`: clean.
- `npm run build:native`: built (mm-midi-test.exe, mm-audio-service.exe).
- `node --import ./test/ts-hooks.mjs --test test/midiQueue.test.ts`: tests 1, pass 1, fail 0.
- `node --import ./test/ts-hooks.mjs --test --test-timeout=60000 test/native/audioServiceV2.test.ts`: tests 26, pass 26, fail 0 (includes "native validators agree with src/shared/audioProtocol.ts" and the new ST6a test).
- `npm run docs:map` regenerated MAP.md (check was stale before).

## Not done (remaining checkpoints, STATE has the plan)
- cp2 src/main bridge feeding MidiClockFollower/MtcFollower and transport following; cp3 leader output; cp4 Sync settings UI, Ctrl K, help/controllers.md, DAW-FEATURE-MATRIX, COVERAGE, real screenshot; cp5 one-hour drift test. Task stays `Status: ready`.
- Full `npm test` not run (only the last commit of the task needs it).

## Codex decision
- Full-frame SysEx is covered by the native unit test only; the test-hook inject path keeps its 4-byte limit.
