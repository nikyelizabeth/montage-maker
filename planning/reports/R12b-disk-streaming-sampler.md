# R12b-disk-streaming-sampler — progress report
Agent: claude-opus
Result: partial

## What / why
Disk streaming for big sample libraries. This session:
- cp1 `native/audio-service/src/SampleStream.h` (`mmstream::BlockPool`, `StreamedSample`, `FrameReader`): pinned preload head read when a sample is added, a background reader thread loads 4096-frame blocks into a RAM-budgeted pool, LRU eviction (head blocks never evicted), evicted blocks are parked until the audio epoch moves on so storage is never rewritten under a reading voice, wait-free audio reads (atomics only), underrun + read-failure counters, pool wiped on reuse and destroy. Also committed the `CMakeLists.txt` change the previous run left uncommitted (it was blocking lane B merges), added the binary to `scripts/build-native.mjs`, and a node wrapper `test/sampleStreamNative.test.ts` (no direct exe launch).
- cp2 `mmsampler::Voice::start(StreamedSample*, Params)` in `SamplerSource.h`: per-render cached block, prefetch 4 blocks ahead, a missing block reads silence and counts one underrun.

## Commits
- cc129ee4f cp1 disk-streaming sample core
- 02bbded8e cp2 sampler voice reads streamed samples

## Tests (real output)
- `npm run build:native`: all targets built incl. mm-sample-stream-test.exe
- `test/sampleStreamNative.test.ts` 1/1 pass (head/stream, budget + eviction, failures, 600 ms concurrent audio-thread integrity with 0 bad reads, voice parity: streamed == ClipBuf bit-exact with pitch/ADSR/release; outrun voice underruns once then plays the right frame)
- `test/samplerNative.test.ts` 1/1, `test/native/audioServiceV2.test.ts` 28/28, sampler TS tests 8/8
- `npm run typecheck` clean
- Full `npm test` not run (not the task's last commit).

## Remaining (in STATE of planning/CODEX-TASK.md)
1. senior-engineer design review: the service has no file or decrypt path; recommended pipe-fed FrameReader (reader thread asks main for blocks; main reads through the existing decrypting reader), so protected media stays decrypted only in pool RAM.
2. cp3 LiveSamplerSource streamed zones, `BlockPool::advance()` per audio callback, `quiesce()` on device stop, offline render parity (no underruns offline).
3. cp4 protocol fields (stream on/off, head size, RAM budget; additive), Settings RAM budget, help page + harness shots + UI self-review.

## Decisions
- Kept protected-media decryption out of native; the service never opens sample files itself in protected projects (safest option, no new crypto policy).

## Manager: delete
- `native/audio-service/src/PluginHost.cpp.tail.txt`, `test/j2kProbe.scratch.test.ts`, `test/tmpMeasureFrameDrift.test.ts` (untracked leftovers from other runs, not mine; left untouched).
