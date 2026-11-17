## STATE (updated 2026-11-17 by claude-opus)
Last commit: cp2 "R12b-disk-streaming-sampler cp2: sampler voice reads streamed samples" (see git log)
Done: cp2 mmsampler::Voice::start(StreamedSample*, Params) in SamplerSource.h: per-render cached block, prefetch kPrefetchBlocks=4 ahead, silence + one underrun per missing block (voice + sample counters); sample_stream_test testVoiceParity: fully resident streamed voice == ClipBuf voice bit-exact (pitch+ADSR+release), outrun voice underruns then recovers; sampleStreamNative 1/1, samplerNative 1/1, audioServiceV2 28/28.
cp1 native/audio-service/src/SampleStream.h (mmstream::BlockPool + StreamedSample: pinned preload head read at add, background reader thread, budgeted block pool, LRU eviction with epoch-parked reuse, wait-free audio reads, read-failure + underrun counters, wipe on reuse/destroy) + test/sample_stream_test.cpp (CMake mm_sample_stream_test, scripts/build-native.mjs binary list) + test/sampleStreamNative.test.ts (1/1 pass, also samplerNative 1/1). Dormant: no consumer yet.
Next action: FIRST a senior-engineer design review (new IPC + protected media): the service has no file/decrypt path today (samples arrive as ClipBuf chunks over the pipe from main, which owns decryption). Recommended design (safest, no new crypto in native): a pipe-fed FrameReader - the BlockPool reader thread posts "need block (sample, frame, frames)" to main; main reads/decodes through the existing (decrypting) reader and answers with a chunk; reader waits with a timeout off the audio thread; protected blocks only in pool RAM. Alternative (service opens plain files directly) rejected for protected projects. Then cp3 LiveSamplerSource (SourceHost.h ~149, Zone holds ClipBuf*) gets streamed zones; engine calls BlockPool::advance() once per audio callback before sources render, quiesce() when the device stops; offline render (SamplerOfflineFeed.h) must not underrun (wait for blocks off the audio thread or render from fully-resident) for preview/export parity. Then FrameReader over the decrypting reader for protected samples + file reader; protocol fields (stream on/off, head frames, RAM budget) in Main.cpp, additive. cp4 Settings RAM budget + help page + harness shots + UI self-review.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: R12b-disk-streaming-sampler
Release: 1.6.14
Requested: 2026-11-12 (Owner 2026-11-12 18:59 PT (DAW gaps round 3 tier 1))
Lane: A
Size: large
Depends: none
Must-not-touch: native/third_party
Start-NOW: no

# Goal
Disk streaming for big sample libraries. Sampler streams long samples from disk with a preload head per sample and a background reader (no disk I/O on the audio thread), voice-steal and underrun handling, RAM budget setting; encrypted samples stream through the decrypting reader.

## Rules
RT-safe; one undo per user action; offline parity where audio changes; protected projects stay encrypted; UIREVIEW after UI; help page + harness shots.

## Manager 2026-11-15 19:52
Placed into lane A after the 1.6.13 tasks (opus, engine). Follow PATENT-CHECKLIST.md.

## Manager note 2026-11-17 02:37
Previous run (sonnet 'claude') stopped: direct launch of build/Release/mm-sample-stream-test.exe was denied, and it left
native/audio-service/CMakeLists.txt modified but uncommitted (this blocks lane B merges). Now Opus. Run native tests through the
npm scripts (npm run test:native / the existing rt-test scripts) rather than launching exes directly; commit the CMakeLists change
together with its test at your first checkpoint.
