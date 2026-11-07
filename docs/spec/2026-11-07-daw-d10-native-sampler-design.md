# DAW-D10 checkpoint 2: native sampler voice design

Status: design for review (no code yet). Oracle: `src/shared/music/samplerVoice.ts` (checkpoint 1).
Contracts read: `native/audio-service/src/RtEngine.h` (ClipBuf/page ring, MonoSource), `SourceHost.h`, `PolySynthSource.h`.

## Goal and non-goals
A sampler instrument source in the existing native graph that plays a loaded sample at a pitch with a linear ADSR and a sample start, fed from audio the protected reader already streams into memory. No new process, no new IPC surface in this checkpoint, no project-format change, no plaintext files.

## Reused parts (nothing new architecturally)
- **Sample storage = existing `ClipBuf`** (stereo float32 at project rate, allocated once for the announced length, streamed in page-aligned chunks by the control thread, `ready[]` flag with release/acquire, `length` atomic). Protected samples reach it through the same protected audio reader/pump that feeds clips today, so they are decrypted only into RAM and never into a decode file or the shared cache. The sampler adds no reader.
- **Voice host = `MonoSource`** (`renderMono`, no wait/alloc/IO, failure silences its segment), created on the control thread and pinned by the published Graph, exactly like `PolySynthSource`. Note events arrive through the existing `mmmidi::Handoff`/`SourceHost` path with the same generation, chase, panic and stop semantics. The sampler does not invent its own event channel.

## Voice model
- Fixed voice pool (default 16, max 32), preallocated in the constructor; steal oldest-released-first, then oldest. No allocation on the audio thread.
- Per voice: `pos` (double, source frames), `ratio`, ADSR state, `gain`. Mapping from note to ratio, linear interpolation, clamping and ADSR are exactly the oracle's `normalizeSamplerParams` and formulas; the native code reproduces them, it does not redefine them.
- Source channels: `MonoSource` is mono, so the sampler renders `(L+R)/2` of the ClipBuf. Unity case (`ratio==1`, gain 1, mono-identical channels) is bit-exact to the oracle. Stereo-preserving sampler output is deferred (needs a stereo source type: separate gate).
- Sample start = `startOffset` frames. Positions at or beyond `length` end the voice; release past the sample end is silent.

## Page streaming and underruns (bounded, explicit)
- Reads go through `pageReady(page)` with a cached page like the clip mixer (`RtEngine.h` ~l.632). A page that is not ready reads **silence for that frame range and increments `std::atomic<uint32_t> underruns`** (relaxed). Never blocks, never decodes, never asks the control thread.
- The control thread, not the audio thread, is responsible for having pages ready. On note-on scheduling it asks the pump to stream the pages covering `[startOffset, startOffset + lookahead)` (lookahead default 2 s of source). The ring is bounded by `kMaxClipBufFrames`/`kMaxStoreFrames`; a sampler patch counts against the same store budget as clips. Over budget: load refused with an explicit error, patch plays nothing (visible state `DspRefused`, existing enum).
- Short samples (<= 10 s, the common one-shot case) are fully resident, so there is no streaming and no underrun path in practice. Long samples use the page flags above.
- Underruns surface in the existing engine status/telemetry next to the clip underrun counter. UI text for it is a later checkpoint.

## Cache ownership and protection
- The ClipBuf is owned by the control-side store; the sampler holds a `shared_ptr<ClipBuf>` copied only on the control thread (as `Clip` does). The audio thread only reads raw pointers kept alive by the Graph.
- Protected media and anything derived from it stay in process memory only: no temp file, no shared cache entry, no log of sample content/paths. A Private window project keeps that rule; unlocking/locking drops the ClipBuf through the existing clip unload (`pages` go silent immediately), and the sampler treats that as underrun-silence, not a crash.
- Offline export uses `OfflineSourceFeed` the same way as `PolySynth`: it loads the sample fully before rendering (no streaming underrun permitted offline; a missing page is an export error, not silence).

## Review outcome (senior-engineer, 2026-11-07): proceed with these changes
Corrections to the text above:
- **No underrun counter exists today** (grep `underrun` in `native/audio-service/src` is empty; the clip mixer just goes silent). The sampler counter and its telemetry path are NEW. Checkpoint 3 adds the atomic counter inside `SamplerSource` only (testable in C++); exposing it through the protocol is a protocol change, done in checkpoint 4 under the owner gate and existing IPC sender checks.
- **Unload does not wipe memory.** `ClipBuf::unload` only clears `ready[]`; the plaintext floats live until the last Graph reference is reclaimed. Checkpoint 3 adds a zero-fill of `data` in the `ClipBuf` destructor (applies to all clips, so protected ones too) with a test that the bytes are zero after reclaim. Until then "drops the ClipBuf" means audibility only.
- **Pump rules:** streaming is driven by the control thread from scheduling/transport position, never by the note event reaching the audio thread (else the first hit of a long sample always underruns). Lookahead start rounds down and end rounds up to `kPageFrames`; a mid-page `startOffset` needs its whole page. `drop()` of pages under a playing voice gives silence plus an underrun, which is accepted.
- **Memory cap:** `ClipBufStore::load` has one shared `totalFrames` budget; the sampler cap (1/4 of `kMaxStoreFrames`) needs its own running total (kept in the sampler bank owner on the control side, summed across all sampler patches).
- **Voice-steal fade:** add a `fadeFrames` parameter (default 0, so cp1 vectors stay valid) to the oracle first; define the same rule for panic/stop.
- **Mono downmix** accepted as deliberate; stereo output goes to `planning/roadmap/DEFERRED-FEATURES.md`.
- Sampler creation is gated on a project that contains a sampler instrument, so video-only projects never start the audio service. Offline export errors if any needed page is not ready (test required). Over-budget refusal returns an error string as well as `DspRefused`.
- Voice math is not re-derived by hand: native is checked against golden vectors generated from `samplerVoice.ts`.

## Checkpoints after this design
3. Native `SamplerSource` + C++ test against golden vectors generated from `samplerVoice.ts` (unity bit-exact, pitch/ADSR within 1e-5, start offset, end-of-sample, underrun counted).
4. Wire `SourceHost` create/params (control protocol additions only if the review agrees) behind `musicStudio`.
5. Multisample mapping, velocity layers, round-robin as pure TS (pure first, like cp1), then native lookup.
6. UI/help/harness. Patch import/export only for formats cleared by licensing; otherwise add to `planning/roadmap/DEFERRED-FEATURES.md`.

## Risks / questions for review
1. Mono downmix now vs a stereo source type: is deferring acceptable?
2. Is lookahead-driven streaming from the control thread safe against the existing pump's chunk/page alignment rules (`kPageFrames` offsets)?
3. Voice stealing click: add a short fixed fade (e.g. 64 frames) in native only? It would differ from the oracle; proposal: oracle gains the same fade parameter first.
4. Memory budget sharing with clips: a large sampler bank can starve clips; proposal: sampler gets a cap of 1/4 of `kMaxStoreFrames`.
