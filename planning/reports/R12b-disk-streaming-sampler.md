# R12b-disk-streaming-sampler — progress report
Agent: claude-opus
Result: done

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

## Session 3 (claude-opus): cp3d main side + cp4 setting/help/shots
- **cp3d** `src/main/samplerStream.ts` `SamplerStreamer` (Electron-free):
  - Streams only when the service speaks protocol 42 and the decoded size is above 16 MiB (about 44 s of stereo at 48 kHz).
  - Decodes ONCE with `decodeToStereo` (live resampler quality) into `<userData>/tmp/sampler-stream/<random session>/<random>.pcm` (exclusive create, mode 0600, never the shared cache). The first use in a process purges the root (leftovers after a crash).
  - Cache files are reused for the session (identity: path, size, mtime, rate, quality), so re-seeding the host on play/locate does not decode again. At the disk quota (8 GiB) unused files are evicted oldest first. Quota, ENOSPC or decode failure leaves no file and no service clip, and the loader falls back to the RAM path.
  - Announce: `streamBudget` once per service run, then `streamClip`, head chunks (16 blocks), and `endClip` with the head length the service replied.
  - Each `streamNeed` is answered with `fs.read` at `frame*8` as a flags-1 chunk, zero-padded past the end. Unknown or unloaded handles are ignored. After a service restart the budget and every head are sent again.
  - `dispose()` stops answering, closes the files and deletes the session directory. It runs on session change and in `resetPlayback` (lock, logout, quit).
  - `sampleLoader.ts` takes an optional `stream`. Only the LIVE loader in `audioPlaybackIpc.ts` gets it; offline render, bounce and freeze loaders are unchanged (RAM, parity kept).
  - `plainSampleRef` returns null (the sample stays RAM-resident) when a protected project or encrypted profile is active (`activeAudioProtectionDomain()`), or when `checkMediaRef` reports a protected source or folder.
- **cp4** "Sampler memory" setting:
  - App file `audiosamplestream` (`{ budgetMb }`; listed in `storage.ts` APP_FILES, so it is encrypted in a protected profile and removed with app data).
  - IPC `audio:sampleStream:get/set` (junk refused) and preload `sampleStreamGet/Set`.
  - Shared `Select` in Audio device setup next to Preview conversion quality: 256 MB / 512 MB (default) / 1 GB / 2 GB / 4 GB, with an i tip.
  - Settings catalog entry `sampler-memory`, so Ctrl K finds it.
  - It applies the next time the audio engine starts, because the service fixes the pool once streaming started.
- Help: new `sampler.md` section "Long samples play from disk" with a real screenshot `images/sampler-memory-setting.png`, and a `devices.md` bullet. Offline help regenerated.
- No new automation command id was added.

### Tests (real output, session 3)
- `test/samplerStream.test.ts` 6/6 at cp3d, later 7/7 with the budget-choices test. `test/sampleLoader.test.ts` 7/7.
- `test/native/sampleStreamService.test.ts` 2/2 against the real service. New case: `SamplerStreamer` feeds the real service, loadedBlocks >= 11, readFailures 0.
- `test/derivedAudio.test.ts` 7/7. `npm run typecheck` clean. `npm run build` ok. `docs:map` regenerated.
- Harness `node planning/app/checks/r12b-sampler-memory.mjs 1366x768`: **13/13 ALL PASS**:
  - opens via Command Search
  - shared Select with label and i tip; default 512; option labels
  - 1 GB saved as 1024; junk refused
  - control visible in all 7 themes

- Full `npm test`, first run: 5756 tests, 5745 pass, **1 fail**. `architectureScaffolding` "repository UI layer allowlist is current" failed with `grown: AudioDeviceSetup.tsx 18 > 16 "view calls IPC (window.api) directly"`. Fixed by moving the two calls into `store/audioDriverSettings.ts`, not by growing the allowlist. The file re-run gave 6/6.
- Full `npm test`, final run: **5756 tests, 5746 pass, 0 fail, 10 skipped**.
- `npm run test:native`: **128 tests, 126 pass, 0 fail, 2 skipped**. The ASIO matrix still logs the known ASIO4ALL host crash as information; it is not a failure.

### UI self-review (shots `planning/app/shots/r12b-sampler-memory-<theme>-1366x768.png`, read Mirage + Light)
| Point | Result |
|---|---|
| Placement | Right column next to Preview conversion quality in the existing 2-column `mu-audio-grid`; fills the gap that was empty before; aligned with the other selects |
| Components | Shared `Select` + `InfoTip` (no raw controls, no new CSS) |
| Text | Label only; the explanation is in the i tip and help page (no paragraph in the working UI) |
| Themes | Text/background contrast fine in Mirage, Studio, Hardware, Light, Gray, Pink, High contrast (harness check) |
| Differences from a mockup | No mockup exists for this setting; it follows the Audio device setup layout |

## Remaining
- None in scope. Owner decision below (protected samples).

## Owner decision needed
- Streaming PROTECTED samples needs main to write the decoded sample cache as an MMENC2 file under the area key. That is the same pattern as `derivedAudio.ts` `encryptedDest`, but it is a new derived artefact on disk. Until the owner confirms, protected samples stay fully in RAM (today's behaviour, nothing weakened).

## Decisions
- Native never opens media files or holds keys; main serves blocks (senior-engineer option C).
- The stream budget is fixed per service run. The audio thread holds the pool pointer for the service's life, so changing the budget needs a service restart.
- Stream answers are not credit-counted (no clipAck). Main answers asks one by one, and the service bounds them at 64 in flight.
- The decoded cache is kept for the whole session (not deleted on each unload). The live host is retired and re-seeded on every play/locate, and deleting on unload would re-decode a long sample each time. The disk quota and LRU eviction bound it, and lock/quit deletes it.
- Encrypted profile or protected project active → every sample stays RAM-resident. This is the safest reading of "protected = source OR area OR project OR strict mode". Strict vault mode implies an encrypted profile.
- The stream threshold (16 MiB), head (16 blocks) and quota (8 GiB) are constants, not settings. Only the RAM budget is user-facing.

## Manager: delete
- `native/audio-service/src/PluginHost.cpp.tail.txt`, `test/j2kProbe.scratch.test.ts`, `test/tmpMeasureFrameDrift.test.ts` (untracked leftovers from other runs, not mine; left untouched).
