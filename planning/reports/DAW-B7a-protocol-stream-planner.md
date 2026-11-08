Task: DAW-B7a-protocol-stream-planner · Result: done

Changes:
- `src/shared/audioProtocol.ts`: PROTOCOL_VERSION 3 (1 and 2 still negotiate). New requests `loadClip`, `endClip`, `unloadClip`, `dropClipRange` (v3-only via `requiredVersion`, validated, unknown fields rejected); new event name `clipAck`. Loop range and locate already exist as `transport` actions, unchanged.
- `src/shared/audioStream.ts` (new, pure): binary chunk codec (frame type 1: u32 handle, offset, frames, flags, then float32 stereo), `resampledLength`, downmix rules (mono centred, 3/4/5/6/8 ch to stereo, 7 and >8 refused), `peakCacheKey`, `timelineSegments` / `neededChunks` / `planStream` (lookahead, loop wrap, cache limit eviction), `CreditWindow` (backpressure).
- `src/main/audioDecode.ts` (new, Electron-free): `decodeToStereo` async generator, FFmpeg decode + swr resample, chunked output, input from a path or a stream (`-i pipe:0`, no temp file), abort kills the process.
- `test/audioStream.test.ts` (new, 15 tests); `test/audioProtocolV2.test.ts`: version expectations updated to 3.
- `docs/DAW-AUDIO-SERVICE.md`: new "Clip streaming, protocol v3" section. `docs/HANDOFF.md`: "Exact next step" now points at the 1.6.5 queue (B7b next).

Commits: bae9868 DAW 1.6.5: DAW-B7a-protocol-stream-planner: protocol v3 clip streaming, playback planner, FFmpeg decode with backpressure

Checks: `npm run typecheck` clean. `test/audioStream.test.ts` + protocol tests: 32/32 pass. Full `npm test`: 1961 tests, 1960 pass, 0 fail, 1 skipped. `npm run build` and `npm run test:native` not run (no native or renderer change; the real service still answers protocol 2, which main accepts).

Agent findings: none. `senior-engineer` was not consulted (the task made it optional; the design reuses the v2 framing and the existing no-path/no-key rule). Recommend it reviews B7b/B7c when the service stores audio and the protected path is wired.

Deviations / open questions:
- I bumped the protocol to 3 rather than extending v2, so the old native service (answers 2) refuses the new requests cleanly; B7b must raise the native version to 3 and implement `loadClip`/binary chunks/`clipAck` with the same validation rules (spec in the docs section).
- `AudioService` has no binary-send method yet; adding `sendFrame` is left for B7b where it is first used.
- The graph description's clip source (`ClipSource`) is not extended to reference a loaded handle; that belongs with the native playback in B7b.
- Decode tests use real FFmpeg on generated WAVs (no mocks). The service-side output-equals-fixture, protected-media scan and renderer-busy tests are B7b/B7c.
- `planning/reports/` was created by this Write (the `mkdir` command was refused in unattended mode).

In-app checks: none (no UI change).

Manual checks needed: none.
