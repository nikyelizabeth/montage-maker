# HW-SCARLETT-2f xrun counter, input picker, soak
Agent: Claude
Result: partial (cp1 + cp2 done; cp3 1 h soak -> queue/3499ulc-HW-SCARLETT-2g-a7-soak.md, it needs a runner-owned background run)

## Commits
- 143cd6d8f cp2 round-trip input picker
- a9f767b63 cp1 shared-mode xrun filter

## cp1 xrun counter
Cause: JUCE's WASAPI input counts every `AUDCLNT_BUFFERFLAGS_DATA_DISCONTINUITY` flag (juce_WASAPI_windows.cpp:1024). On the Solo 3rd gen in shared mode at 441 frames it fires ~12/s while the recorder pulls the expected frames.
Before (hw.ps1 check hw-scarlett-wasapi-sweep.mjs a2 60 wasapi-shared 441): xruns 739, callbackOverruns 0, recDropped 0, recGaps 0, recFramesPulled 2646441 vs 2646000.
Fix (Codex decision: safest, no RT-path change): `native/audio-service/src/XrunFilter.h` `mmxrun::Filter`, control thread only, used for `wasapi-shared` by `Engine::pollXruns()` (once per tick). A flag counts only if, within 250 ms, the engine's rendered-block count lagged wall time by >= 3 blocks. Other backends still report the raw device counter. All `getXRunCount` call sites now go through `xruns()`.
After (2 runs, same command): xruns 0, callbackOverruns 0, recDropped 0, recGaps 0 (result files planning/hw-results/HW-SCARLETT-2-a2-wasapi-shared-1794609044430.json and ...227517.json; the first run, ...6814.json, is the 739 baseline).
Forced underflow: native `mm-xrun-test` (test/xrunFilterNative.test.ts) feeds a 60 ms render stall with a flag -> counts exactly 1; 12/s spurious flags and 1-2 block jitter -> 0. Output: `xrun filter: all passed`.
Not done: a real forced underflow on the device (no service test hook without a protocol change; out of Owns).

## cp2 input picker
`Record input` select (Input 1..8) in the Measure round trip confirm, remembered per input device in localStorage (`src/shared/roundTripInput.ts`); preload `measureRoundTrip(inputChannel)`, IPC `audio:measureRoundTrip` normalizes it and passes it to `DeviceController.measureRoundTrip`. test/roundTripInput.test.ts 3/3. Codex decision: fixed list 1..8 because the device state does not expose the input channel count (service still refuses a number the device lacks).
No in-app screenshot taken (small UI add inside an existing popover); visual check deferred.

## Tests
- `npm run typecheck`: ok.
- roundTripInput 3/3, asioDevices 20/20, xrunFilterNative 1/1, audioServiceV2 27/27 (run before the final filter tweak; the tweak is in a header only used by Main.cpp's poll).
- Full `npm test` not run (partial task).

## Follow-ups
- 3499ulc: A7 soak.
- Docs/help for the new picker not updated.

## Re-promotion 2026-11-18 (Agent: claude-opus)
Result: done. All three checkpoints were already complete; nothing redone:
- cp1 a9f767b63 (xrun filter, 60 s shared 441: xruns 739 -> 0; forced underflow counts 1 in mm-xrun-test).
- cp2 143cd6d8f (Record input picker, roundTripInput 3/3).
- cp3 e751d2f12 (HW-SCARLETT-2g: 1 h A7 soak shared 441, Output R -> Input 2: xruns 0, callbackOverruns 0, recDropped 0, recGaps 0; planning/hw-results/HW-SCARLETT-2-a7-wasapi-shared-1795043783867.json).
No code changed in this session, so no tests run. Help gap (devices.md still says "output 1 to input 1", confirm shot predates the picker) queued as planning/queue/3499ulbb-HELP-round-trip-input-picker.md.
Pre-existing dirty tracked paths (shots, queue deletions, UX map etc.) were not touched or committed.
