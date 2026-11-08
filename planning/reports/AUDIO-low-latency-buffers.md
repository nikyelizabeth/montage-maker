# AUDIO-low-latency-buffers-and-recording-preset

Agent: claude
Result: partial (checkpoints 1, 2, 2b, 2c, 4, 5 done; checkpoint 3 = pure rules done and tested, wiring moved to planning/queue/3443a-AUDIO-recording-preset-wiring.md)

## What changed
- `src/shared/audioDevices.ts`: BUFFER_SIZES = 16..4096; `validBufferSize`, `selectableBuffers`, `bufferNote` (16/32 and 4096+ notes with ms), `nearestBuffer`, `validateChoice(v, reported)` (8192/16384 or any 16..16384 size only when the device reports it), `resolveChoice` falls back to the nearest reported size with a notice (saved choice kept), Recording preset rules (`normalizeRecordingPreset`, `recordingPresetBuffers` max 2048, `planRecordingBuffer` never switches mid-take, `xrunsSince`).
- `src/main/audioDevices.ts`: open() validates against the cached reported sizes. `src/shared/audioProtocol.ts`: list extended to 16..16384 (range check only; main did the device check).
- `native/audio-service/src/Main.cpp`: kBufferSizes extended; openDevice and device listing accept 16..16384.
- `AudioDeviceSetup.tsx`: size list from `selectableBuffers`, note shown under the grid.
- Help: docs/help/music/devices.md. No new screenshot (UI change is a text note; not harness-checked, stated honestly).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/audioBufferSizes.test.ts test/audioDevices.test.ts`: 21 tests, pass 21, fail 0.
- `npm run typecheck`: clean.
- `npm run build:native` then `hw.ps1 test-native`: tests 52, pass 52, fail 0 (real device Odyssey G95SC reports buffer 480 only; 16/32 not testable on hardware here).
- `test/native/audioBufferSizesNative.test.ts` (added to test:native): null device opens and renders 48000 frames at 16, 32, 4096, 8192, 16384; size 100 refused. pass 1/1.
- Full `npm test` not run (task is partial; to run before the last commit of the follow-up).

## Deviations / follow-ups
- Checkpoint 3 wiring (persist, UI, reopen on arm/stop, xrun per take) is in 3443a. Help says it is not yet wired.
- Offline render/export does not use the device buffer; no change made there.
