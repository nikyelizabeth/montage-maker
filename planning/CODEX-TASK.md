## STATE (updated 2026-11-17 by claude-opus, session 2)
Last commit: cp3c "R12b-disk-streaming-sampler cp3c: live sampler plays streamed zones" (see git log)
Design (senior-engineer review 2026-11-17, accepted): option C. Main decodes each streamed sample ONCE (same decodeToStereo path, project rate) into a main-owned cache file in a per-profile private dir under userData (e.g. tmp/sampler-stream/<session>/, random names, exclusive create; NOT the shared cache; main deletes on unload/project close/service restart/quit/lock, purges the dir at startup); the service never opens files or holds keys - it asks main for blocks over the pipe and main answers from the cache file with fs.read at an offset. Unprotected samples only for now; PROTECTED samples stay fully RAM-resident (today's path) until the owner confirms an MMENC2 decoded cache (new derived artefact; ask in the report). "Protected" = source OR area OR project protected OR strict mode. Blockers to honour: lock cancels asks, drops streamed clips, wipes the pool; control thread never waits on the reader (done in cp3a: async asks, timeout). Recommendations: size threshold (only samples above N MB stream), prefetch depth configurable + asks drained promptly (not only on the 10 ms poll), disk quota + ENOSPC -> fall back to RAM/refuse, session-scoped cache identity (source, rate, srcQuality, trim), RAM budget = app setting (project format unchanged), SamplerBudget counts head+pool for streamed samples. Offline render: never silence-on-miss (an underrun fails the job); waiting must not be on the control loop that delivers answers (deadlock); offline calls advance()/quiesce(); cache complete before the sample is playable.
Done: cp3c (done before cp3b so the protocol has a consumer) SourceHost.h SamplerZoneSpec::stream (exactly one of buf/stream, else "sampler zone has no sample"), LiveSamplerSource Zone::stream + streamOwners (pins the StreamedSample; control thread must pool.remove() it only after the source is released), noteOn starts streamed voices; OfflineSourceFeed refuses streamed zones ("streamed sampler zones cannot render offline") - offline resolves to ClipBufs until offline wait-for-blocks exists; live_sampler_test streamed-zone case (plays like a ClipBuf zone, pinned, both-set refused); polySynthNative 1/1, sampleStreamNative 1/1, samplerNative 1/1, build:native ok.
cp3a SampleStream.h BlockSource (async, non-blocking request() queued on the reader thread; BlockPool::complete() on the control thread copies + publishes; kMaxInFlight 64; kInFlightTimeoutMs 2000 -> read failure, re-asked if still wanted; remove() drops outstanding asks; late/duplicate/unaligned answers ignored), add(s, head, headData, headDataFrames) takes the head from main's data for async samples; tests testAsyncSource + testAsyncCapAndTimeout; sampleStreamNative 1/1, samplerNative 1/1, build:native ok, typecheck clean.
cp2 mmsampler::Voice::start(StreamedSample*, Params) in SamplerSource.h: per-render cached block, prefetch kPrefetchBlocks=4 ahead, silence + one underrun per missing block (voice + sample counters); sample_stream_test testVoiceParity: fully resident streamed voice == ClipBuf voice bit-exact (pitch+ADSR+release), outrun voice underruns then recovers; sampleStreamNative 1/1, samplerNative 1/1, audioServiceV2 28/28.
cp1 native/audio-service/src/SampleStream.h (mmstream::BlockPool + StreamedSample: pinned preload head read at add, background reader thread, budgeted block pool, LRU eviction with epoch-parked reuse, wait-free audio reads, read-failure + underrun counters, wipe on reuse/destroy) + test/sample_stream_test.cpp (CMake mm_sample_stream_test, scripts/build-native.mjs binary list) + test/sampleStreamNative.test.ts (1/1 pass, also samplerNative 1/1). Dormant: no consumer yet.
Next action: cp3b Main.cpp protocol (additive): `loadStreamClip {handle, frames, headFrames}` creates a head-only ClipBuf (head chunks via the existing binary path) + a StreamedSample whose BlockSource pushes asks into a mutex queue; the control loop drains it every iteration (and uses a short sleep while asks are outstanding) and sends `streamNeed {handle, frame, frames}` events; main answers with a binary chunk flags=1 (stream block, no clipAck; flags=1 with frames=0 = failure) routed to BlockPool::complete; one BlockPool per service sized by a `streamBudgetBytes` setting; counters in status. Zone resolve (Main.cpp ~5134) uses the StreamedSample for a streamed handle; engine calls BlockPool::advance() once per audio callback before sources render (find the callback in RtEngine.h/Main.cpp), quiesce() when the device stops; pool.remove() after the instrument host retires. Then main side (src/main/audioPump.ts or a new samplerStream.ts): cache file writer + block server, threshold, lock/close cleanup. (Old note, cp3c part done:) LiveSamplerSource (SourceHost.h ~149, Zone holds ClipBuf*) gets streamed zones; engine calls BlockPool::advance() once per audio callback before sources render, quiesce() when the device stops; offline render (SamplerOfflineFeed.h) must not underrun (wait for blocks off the audio thread or render from fully-resident) for preview/export parity. Then FrameReader over the decrypting reader for protected samples + file reader; protocol fields (stream on/off, head frames, RAM budget) in Main.cpp, additive. cp4 Settings RAM budget + help page + harness shots + UI self-review.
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
