# Task
Status: queued
Model: sonnet
Id: SEC-scratch-intermediates
Release: 1.6.11
Lane: A
Size: large
Depends: 3600s3b
Owns: src/main/library/access.ts, src/main/proxies.ts, src/main/privateRender.ts, src/main/jobs.ts (privateJobDir use only), src/main/estimate.ts (privateJobDir use only), src/main/extract.ts (outputStaging use only), src/main/animatedWebp.ts, src/main/protectedStreams.ts, src/main/scratch.ts, tests, docs/SECURITY.md
Must-not-touch: MMENC2 format, key handling rules
Design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.3 (remainder of SEC-ephemeral-encrypted-scratch)

Goal: finish removing plaintext staging for derived files. SEC-ephemeral-encrypted-scratch delivered `src/main/scratch.ts` (per-session in-memory key, MMENC2 scratch files, crypto-erase in `clearStaging` on lock/quit), `runFfmpegBuffer` (stdout result) and converted thumbnails, filmstrips, waveform outlines and photo previews. What is still plaintext (restricted by icacls only): video/audio/alpha-motion previews in `proxies.ts` (`stagingTemp`), conversion/split/extract outputs waiting for their Library copy (`outputStaging` in `extract.ts`, `library/outputs.ts`), export intermediates (`privateJobDir` in `jobs.ts`, `estimate.ts`), animated WebP conversion.

Manager decisions (made by the previous session, safest option):
- Scratch is session-wide: a lock of any area destroys the key and every scratch file (a job of another area re-runs).
- FFmpeg cannot write an encrypted file itself. A seekable output (faststart MP4, WebM with cues) therefore goes: FFmpeg -> fragmented/seek-free container on `pipe:1` -> `scratchWriter` (encrypted), and a second pass reads it back through a loopback stream over the scratch file (a second `ProtectedStreamRegistry` opened with `openScratch`, revoked in `destroyScratch`) to produce the final seekable file, which is written into the area's encrypted cache by a pipe + `ChunkedWriter`. If the second pass can't be seek-free, the container choice must be verified in the preview player first (fragmented MP4 without sidx has unknown duration in Chromium: measure before switching previews).
- Intermediates that the next FFmpeg stage reads (privateJobDir clips, scene composites, panel streams) are written as seek-free MKV/TS through the pipe into scratch and read back through the scratch stream; text images are made in memory.
- Never fall back to a plain temp file silently: if a route is impossible, strict mode refuses (existing behaviour) and the item is listed in SECURITY.md.

Checkpoints
1. Video/audio/alpha previews through pipe + scratch (or direct ChunkedWriter into the area cache). Done when: preview plays in the app harness (1 check), marker scan finds nothing under %TEMP% and app data.
2. `outputStaging` users (extract.ts conversions/splits, library/outputs.ts) use scratch; `reopenOutputStaging` after a lock fails cleanly. Done when: marker scan test for convert and split.
3. `privateJobDir` intermediates (jobs.ts, estimate.ts, privateRender.ts) on scratch; export result unchanged (preview/export parity test still green). Done when: marker scan test for export.
4. Animated WebP conversion on scratch; remove `stagingTemp`/`outputStaging`/`privateJobDir`/`stage` plaintext code when no caller remains (or keep only behind `MM_PROTECTED_STREAMS=0` with a test). Done when: grep shows no plaintext callers; SECURITY.md "Where unencrypted copies can exist" item 2 lists no remaining exception.
