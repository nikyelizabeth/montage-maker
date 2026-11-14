# SEC-hardening-electron-ffmpeg-capture-dumps-d
Agent: Claude
Result: partial

## What
- Checkpoint 2 done: `withLocalWhitelist` (src/main/protectedPaths.ts) inserts `-protocol_whitelist file,pipe,crc,subfile,concat` before every local `-i` (FFmpeg applies the option to the next input only). Wired through `withStreamOptions`, which `localArgs` already calls for every `runFfmpeg`/`runFfmpegBuffer` launch. Protected-stream launches keep their loopback whitelist; `scheme://` inputs are left alone. No site needed network protocols.
- New test `test/ffmpegProtocolWhitelist.test.ts` lists every direct FFmpeg spawn site in src/main with its decision (ffmpeg.ts whitelisted; benchmark, library embedder/analyse deferred; hardware and j2k skipped) and fails on a new undecided site.
- docs/SECURITY.md checklist updated.

## Checks (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/ffmpegProtocolWhitelist.test.ts test/protectedStreams.test.ts`: 11 pass, 0 fail (includes real FFmpeg decode through the stream and runFfmpegBuffer).
- `... ffmpegProtocolWhitelist ffmpegSegmentSmoke extractProxy hdrKeep eq`: 22 pass, 0 fail (real clips: precise HEVC cut, thumbnail, Convert chains).
- Full `npm test` not run (small change; not the last commit of a stage).

## Not done
- Checkpoint 1 (packaged check) needs a `dist` build; deferred to queue/3600s3ga-SEC-hardening-electron-ffmpeg-capture-dumps-e.md.

## Deferred risks
- Direct spawns outside localArgs (benchmark, library embedder/analyse, ffprobe capture()) are not whitelisted.
