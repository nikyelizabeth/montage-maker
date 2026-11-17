# R12b-disk-streaming-sampler — progress report
Agent: claude-opus
Result: partial

## What / why
Disk streaming for big sample libraries.

Session 1:
- cp1 `native/audio-service/src/SampleStream.h` (`mmstream::BlockPool`, `StreamedSample`, `FrameReader`): pinned preload head, background reader thread, RAM-budgeted block pool, LRU eviction (head never evicted), epoch-parked reuse, wait-free audio reads, underrun + read-failure counters, pool wiped on reuse and destroy. Committed the leftover `CMakeLists.txt` change; node wrapper `test/sampleStreamNative.test.ts`.
- cp2 `mmsampler::Voice::start(StreamedSample*, Params)`: per-render cached block, prefetch 4 blocks ahead, silence + one underrun per missing block.

Session 2:
- **senior-engineer design review** (as STATE asked). Verdict: proceed with option C. Main decodes each streamed sample once into a cache file that main owns. The service asks main for blocks over the pipe, so native never opens media files or holds keys. Accepted findings:
  - Protected samples stay fully RAM-resident (today's path) until the owner confirms (see Owner decision below).
  - "Protected" means the source OR the area OR the project is protected, or strict mode is on.
  - The cache lives in a per-profile private dir (not the shared cache). It is purged at startup and deleted on unload, close, restart, quit and lock.
  - The control thread never waits on the reader thread.
  - Offline renders never play silence for a miss.
  - Unimplemented recommendations are recorded in STATE: size threshold, disk quota with ENOSPC fallback, session-scoped cache identity, configurable prefetch depth.
- **Deadlock found in my own earlier plan**: the pool's reader holds the pool mutex during a read. A blocking pipe-fed reader would therefore wait on the control thread, which in turn waits on that mutex. Fixed by design in cp3a.
- cp3a: asynchronous `BlockSource`.
  - The reader thread only queues an ask (non-blocking).
  - `BlockPool::complete()` on the control thread copies and publishes the block.
  - At most 64 asks in flight. An ask unanswered after 2 s counts as a read failure and is asked again if still wanted.
  - `remove()` drops outstanding asks. Late, duplicate and unaligned answers are ignored.
  - For async samples, main hands over the head.
- cp3c: `LiveSamplerSource` plays streamed zones.
  - `SamplerZoneSpec::stream`: a zone has exactly one of clip or stream.
  - The source pins its StreamedSamples.
  - `OfflineSourceFeed` refuses streamed zones.
- cp3b: protocol 42.
  - New `SampleStreamBroker.h` holds the service-side glue.
  - New requests `streamBudget {bytes}` and `streamClip {handle, sampleRate, frames, headFrames}`. The head is a normal head-only ClipStore clip.
  - New event `streamNeed {handle, frame, frames}`. Main answers with a binary chunk with flags=1 and gets no clipAck.
  - The control loop drains asks every iteration and polls at 1 ms while asks are outstanding.
  - `Engine::streamPool.advance()` runs once per audio callback.
  - Live zone resolve uses the StreamedSample, and SamplerBudget reserves only the head.
  - The **offline zone resolve refuses streamed handles**. Without that, a head-only clip would silently cut the sample in an export.
  - `instrumentStatus.stream` reports the counters.
  - TS side: protocol 42 constants, validator, `encodeClipChunk(..., flags)`.
  - **Bug found by the new test**: `AudioService` coalesced `streamNeed` events (latest wins), which dropped asks. Fixed: never coalesced, like `clipAck`.

## Commits
- cc129ee4f cp1 disk-streaming sample core
- 02bbded8e cp2 sampler voice reads streamed samples
- 71bbd1b3e cp3a async block source
- e53141965 cp3c live sampler plays streamed zones
- 496cbd48d cp3b protocol 42 streamed sampler samples

## Tests (real output, session 2)
- `npm run build:native`: all targets built, no errors.
- `test/sampleStreamNative.test.ts` 1/1. Covers the async source, cap and timeout, and the broker. Sample-stream binary output: "all passed".
- `test/polySynthNative.test.ts` 1/1, including the new streamed-zone live-sampler case.
- `test/native/sampleStreamService.test.ts` 1/1, against the real service:
  - head streamed as a clip; 11 block asks answered; no duplicate asks; 0 read failures; 0 in flight at the end
  - offline render refused
  - unload forgets the stream; a late answer is ignored
  - budget fixed once streaming started
- Combined run of audioProtocolV2, audioServiceV2, audioClipNative, lowLatencyRecord, instrumentSamplerWire, polySynthNative, samplerNative and sampleStreamNative: **61/61 pass**.
- `npm run typecheck` clean. `npm run docs:map` regenerated (2494 files).
- Full `npm test` / `npm run test:native` not run: this is not the task's last commit.

## Remaining (STATE of planning/CODEX-TASK.md has the exact next action)
1. cp3d, main side (new `src/main/samplerStream.ts` + wiring):
   - For unprotected samples above a size threshold: decode once into the private cache file, send `streamClip` + the head, and answer `streamNeed` with `fs.read`.
   - Disk quota with ENOSPC fallback to `loadClip`.
   - On lock or close: unload the streamed clips and delete the cache.
   - Offline renders keep loading samples fully.
   - Never use a streamed handle as a timeline clip or IR.
2. cp4: Settings RAM budget (sent as `streamBudget` before the first `streamClip`), help page, harness shots, UI self-review.
3. Full `npm test` + `npm run test:native` once, then report, `Status: done`.

## Owner decision needed
- Streaming PROTECTED samples needs main to write the decoded sample cache as an MMENC2 file under the area key. That is the same pattern as `derivedAudio.ts` `encryptedDest`, but it is a new derived artefact on disk. Until the owner confirms, protected samples stay fully in RAM (today's behaviour, nothing weakened).

## Decisions
- Native never opens media files or holds keys; main serves blocks (senior-engineer option C).
- The stream budget is fixed per service run. The audio thread holds the pool pointer for the service's life, so changing the budget needs a service restart.
- Stream answers are not credit-counted (no clipAck). Main answers asks one by one, and the service bounds them at 64 in flight.

## Manager: delete
- `native/audio-service/src/PluginHost.cpp.tail.txt`, `test/j2kProbe.scratch.test.ts`, `test/tmpMeasureFrameDrift.test.ts` (untracked leftovers from other runs, not mine; left untouched).
