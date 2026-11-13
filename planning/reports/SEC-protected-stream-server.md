# SEC-protected-stream-server
Agent: Claude
Result: done

## What and why
FFmpeg/ffprobe now read protected Library items (`mmlib:` inputs after `-i`, and `probeMedia`) through a loopback Range server instead of a staged plaintext copy (design: planning/design/NO-PLAINTEXT-ON-DISK.md 3.1, 3.4). Journey impact: none visible; strict mode no longer blocks these input reads (no copy is made).

## Commit
735b5b6f (develop), tagged `[major]`.

## Touched modules
- `src/main/protectedStreams.ts` (new): `ProtectedStreamRegistry` (issue/revoke, 192-bit token per input, `revokeDomain`/`revokeAll`, server only listens while a stream is open, Host must be 127.0.0.1, HEAD/GET/Range 200/206/416, `Cache-Control: no-store`, in-flight responses destroyed on revoke, bytes re-checked after each read).
- `src/main/protectedPaths.ts`: `LocalOptions`, `LocalFile.revoked`, `STREAM_URL`, `withStreamOptions` (adds `-protocol_whitelist http,tcp,file,pipe,crypto`), `localArgs` returns `revoked()` and streams `-i` inputs only; animated WebP never streams.
- `src/main/library/access.ts`: `streams` registry (opens via `openEncrypted`), `localOrStage` (stream first, staging fallback for unservable inputs or `MM_PROTECTED_STREAMS=0`), `closeReaders` revokes streams synchronously first.
- `src/main/ffmpeg.ts`: a run whose stream was revoked fails and deletes its output (last argument unless pipe/null/`-i`) even when FFmpeg exits 0; same check in `runCapture` and `probeMedia`.
- Docs: SECURITY.md limit 2 rewritten (narrowed), MAP regenerated.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test --test-force-exit test/protectedStreams.test.ts`: 5 tests, pass 5, fail 0 (HEAD/Range/416/404-wrong-token; lock cuts a response; ffmpeg decodes moov-at-end and faststart clips and ffprobe works; mid-job lock fails the job and removes the output; marker scan of TEMP is empty while streaming and finds the marker when the old staging path is forced).
- `npm run typecheck`: clean.
- Full suite: first `npm test` exited 1 and its output was truncated by the tool, so the failing test was not seen. Rerun with `--test-reporter=dot`: 4503 dots, no failure marker, exit 0. I could not identify what failed in the first run (likely a load-related flake); not claimed as explained.
- No app harness check (no UI change).

## Decisions
- Fallback switch is the env var `MM_PROTECTED_STREAMS=0` plus automatic fallback when issuing a stream fails for a reason other than a lock; no new Settings UI (out of Owns). A user-facing setting can follow.
- Non-`-i` uses of a protected reference (e.g. positional ffprobe args) still use staging.
- Tokens are not bound to a connection count (stage 1 accepted in the manager decisions); the lease ends with the job.
- FFmpeg children are not force-killed on lock; their input is cut and the runner fails the job. Job cancel already kills via the abort signal.

## Not done / follow-ups
- Outputs, intermediates, thumbnails/proxies/peaks produced through staging remain plaintext-on-disk: tasks 3600s3b/3600s3c (already queued).
- Thumbs/proxies/peaks/split/convert call sites go through `runFfmpeg`/`runCapture`/`probeMedia`, so they stream where their input is `-i`; I did not audit each caller individually for positional protected arguments.
- Manager: delete `planning/_full-test.txt` (scratch from the full-suite rerun; agents cannot delete files).
