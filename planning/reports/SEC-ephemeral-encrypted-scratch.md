# SEC-ephemeral-encrypted-scratch
Agent: Claude
Result: partial (checkpoints 1, 3, 4 done; checkpoint 2 partly; remainder queued as 3600s3ca-SEC-scratch-intermediates)
Touched modules: `src/main/scratch.ts` (new), `src/main/library/access.ts`, `src/main/ffmpeg.ts`, `src/main/thumbs.ts`, `src/main/frameStrip.ts`, `src/main/proxies.ts`, docs/SECURITY.md, docs/MAP.md.

## Commits
- 30703eea cp1: scratch key + helper, destroyed from `clearStaging` (every lock and quit)
- 9791a6f1 cp2a: protected thumbnails, filmstrips, waveform outlines, photo previews without a plaintext file
- final commit: cp3 test, cp4 SECURITY.md, MAP, follow-up queue file, report

## What
- cp1 `scratch.ts`: one random 256-bit key + random domain per session, memory only. `scratchPath/Write/Writer/Read/openScratch/scratchRemove`, `destroyScratch` zeroes the key synchronously, closes readers, aborts writers, removes the folder; `resetScratch` starts a new session with a new key. `clearStaging()` (called on every lock and on quit) crypto-erases scratch; `cleanStaleStaging` removes a crash leftover. Codex decision: scratch is session-wide (a lock of any area ends it) because it is the safe option; a job of another area re-runs.
- cp2a: new `runFfmpegBuffer` (ffmpeg.ts): FFmpeg result on stdout via the protected stream input, fails on lock mid-run, size cap. Used for thumbnails (thumbs.ts), filmstrip tiles (frameStrip.ts), waveform PCM (proxies.ts). Photo/alpha-still previews are made in memory and sealed with `writeEncrypted` (no part file).
- cp3: `Cache-Control: no-store` was already set on every decrypted `media:` response (`mediaProtocol.ts`, `decryptedHeaders`); added `test/mediaProtocolNoStore.test.ts` pinning it for whole/range/416/empty responses and that plain files are unchanged. A Chromium-cache folder scan in the real app was not run (header + unit test only).
- cp4: SECURITY.md items 2 and 3 rewritten with what is done and what remains.

## Not done (checkpoint 2 remainder) and why
Video/audio/alpha-motion previews (`stagingTemp` in proxies.ts), conversion/split outputs (`outputStaging`), export intermediates (`privateJobDir`), animated WebP. FFmpeg cannot write an encrypted file; seekable outputs (faststart MP4) cannot go to a pipe, and fragmented MP4 without sidx has unknown duration in Chromium, which I could not verify without the player harness. Replacing them blind risked regressing preview/export. Plan and manager decisions are in `planning/queue/3600s3ca-SEC-scratch-intermediates.md` (depends on 3600s3b, which owns the protected-output pipe). The "marker scan finds nothing under %TEMP% for preview, export, convert, split, thumbnails, proxies, waveform" criterion is therefore met for thumbnails, strips, waveform, photo proxies (test below) only.

## Tests (real output)
- `test/scratch.test.ts` 4/4: no marker in files; read back; after destroy old file, open reader and new calls fail; new session after reset.
- `test/protectedStreams.test.ts` 6/6 (new: runFfmpegBuffer returns JPEG/PCM, size cap, nothing under TEMP).
- `test/mediaProtocolNoStore.test.ts` 2/2; `test/privateRender.test.ts`, `foundations/assetSecurityIntegrity`, `qaFixes162` pass.
- `npm run typecheck` ok; `npm run docs:map:check`: "docs/MAP.md is current."
- Full `npm test`: tests 4507, pass 4504, fail 0, cancelled 0.
- No in-app harness check run (no UI change).

## Follow-ups
- queue/3600s3ca-SEC-scratch-intermediates.md (cp2 remainder).
- Deferred risk: until it lands, SECURITY.md limit 2 still lists staging for video previews, conversion outputs, export intermediates.
