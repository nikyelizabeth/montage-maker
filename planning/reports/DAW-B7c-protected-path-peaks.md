Task: DAW-B7c-protected-path-peaks
Result: partial (the named scope is done; the main-side stream pump is not part of it and is still open, see below)

Changes:
- `src/main/audioProtected.ts` (new): `readableFromEncrypted` decrypts an `EncryptedReader` 1 MiB at a time in memory into a Readable for FFmpeg stdin. No staging file, reader (key, chunk cache) closed with the stream.
- `src/shared/audioPeaks.ts` (new): `PeakBuilder`, int16 min/max per block per channel, `MMPK1` encode/strict decode.
- `src/main/workers/peaks-worker.ts` (new): worker thread that builds peaks from transferred stereo chunks.
- `src/main/audioPeaks.ts` (new): `getPeaks` (cache by `peakCacheKey`, decode into worker, stale entries of older fingerprints removed), `plainPeakStore`, `encryptedPeakStore` (area key, locked = no read/write).
- `src/main/audioSources.ts` (new): Electron glue `peaksFor` (protected: stream + encrypted `cache/<area>/waves` store; plain: path + plain store). Not imported by anything yet, so the build tree-shakes it and `peaks-worker` is not emitted.
- `test/audioProtected.test.ts` (new, 3 tests).
- `docs/DAW-AUDIO-SERVICE.md` ("Protected path and peaks"), `docs/HANDOFF.md` (Exact next step now points at the 1.6.5 queue, as asked).

Commits: 460a302 DAW 1.6.5: DAW-B7c-protected-path-peaks: ...

Checks:
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/audioProtected.test.ts`: 3/3 pass.
- `npm run build`: ok. Full `npm test` not run (B7 continues in later tasks; CLAUDE.md says once before the last commit).

Agent findings: none consulted.

Deviations / open questions:
- The main-side pump (`decodeToStereo` chunks -> `AudioService.sendBinary`, `CreditWindow` with non-coalesced `clipAck` credit) and IPC/import wiring were not in this task's named scope and are not done. HANDOFF records it as open (fold into 3280d or a separate pump task). `peaksFor` is also unused until then, so the `?nodeWorker` bundling of the peak worker is not yet exercised by the build (typecheck accepts it; same pattern as `image-worker`).
- Protected peaks are encrypted-on-disk (not memory-only), following how thumbs/sound outlines (`waves`) are stored.
- Test-time temp-folder scan redirects TEMP/TMP to a private folder during the test and asserts it stays empty; it covers this decode path only, not the future pump.

In-app checks: none (no UI in this task).

Manual checks needed: none yet; the protected playback end-to-end check belongs after the pump and UI exist.
