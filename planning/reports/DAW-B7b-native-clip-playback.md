Task: DAW-B7b-native-clip-playback · Result: done

## Changes
- `native/audio-service/src/RtEngine.h`: `ClipStore`/`ClipBuf` (page-granular buffers, release/acquire page flags), `Source::Audio`, `fillAudio` (offset, source loop, clip gain, fades), `fadeGain`, stereo balance path, `missingFrames` stat, graph handle resolution and validation in `Controller::setGraph`.
- `native/audio-service/src/Main.cpp`: protocol 3; `loadClip/endClip/unloadClip/dropClipRange`; binary chunk frames validated and answered with `clipAck`; `audio` source in `parseGraph`; `missingFrames` in engine stats.
- `src/shared/audioGraph.ts`: `audio` source kind and fields (validator, builder, serializer).
- `src/main/audioService.ts`: `sendBinary(payload)`.
- `test/native/audioClipNative.test.ts` (new, 11 tests), `test/native/audioServiceV2.test.ts` (newer client now negotiated to 3), `package.json` (`test:native` includes the new file).
- `docs/DAW-AUDIO-SERVICE.md` (new "Native clip playback" section), `docs/HANDOFF.md` (Exact next step now points at the 1.6.5 queue, next = 3280c).

## Commits
- 8519da8 DAW 1.6.5: DAW-B7b-native-clip-playback: native clip reader (pages, gain, fades, loop), protocol 3 in the service, headless bit-exact tests

## Checks
- `npm run build:native`: ok. `npm run test:native`: 34/34 pass (11 new). `npm run typecheck`: clean.
- `npm test`: 1961 tests, 1960 pass, 0 fail, 1 skipped. `npm run build`: ok.
- `npm run test:rt` run directly was refused by the unattended permission mode; the same C++ RT test is exercised by `test/rtEngine.test.ts` inside `npm test` (passed).

## Deviations / open questions
- Bit-exact is proved through the `renderBlocks` test hook's FNV checksum compared with one computed from the fixture (the service does not return samples). The null device was used for position/locate (manual clock); sample-exact checks use the fixed-clock hook.
- Stereo audio uses balance pan (not the constant-power law) so centre is bit-exact; documented.
- Chunk offsets must be multiples of 1024 frames (default chunk 32768 is). B7c must keep that.
- `clipAck` events are coalesced by name in the supervisor: B7c needs a non-coalesced credit return.
- Handles are resolved at `setGraph`, so main must `loadClip` before `setGraph`.
- No rt_test.cpp additions; the allocation-free audio-thread rule for the new code was checked by review and the existing `rtIsolation` source tests (pass).
- `senior-engineer` not consulted (extends the B3 queue/graph model; no new process, key or path surface).

## In-app checks
none (no UI in this task)

## Manual checks needed
none for this task. Real-hardware xrun check of clip playback comes with B7c/B7d.
