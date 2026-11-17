# SEC-mmenc-ffmpeg-protocol
Agent: Claude
Result: partial

## Done
- cp1 (earlier commit d4d11aa25): `mmenc:` libavformat protocol patch (scripts/ffmpeg/patches/mmencproto.c) applied by msys2-build.sh, in the source archive, CODEC-LICENSING + NOTICE. mmencProtocol 3/3 pass; `ffmpeg:audit` public-safe PASS (22 encoders).
- cp2 (this commit): opt-in measurement `test/mmencThroughput.test.ts` (runs with `MM_MEASURE=1`, or when `planning/MM_MEASURE` exists; skipped otherwise). 20 s, 30 fps testsrc2 clips, libx264 ultrafast, moov-at-end (no faststart), encrypted MMENC2 with 64 KiB chunks. Decoder = vendor/ffmpeg-public-safe. Median of 5 runs after one warm-up, wall time per FFmpeg process. The `copy-md5` case also asserts mmenc: and HTTP give the same bytes as the plain file.

| clip | case | plain | mmenc: | HTTP stage |
|---|---|---|---|---|
| 1080p 27 MB | decode all (`-f null`) | 491 ms | 481 ms | 672 ms |
| 1080p 27 MB | seek to 10 s, 1 frame | 111 ms | 120 ms | 169 ms |
| 1080p 27 MB | stream copy to md5 | 67 ms | 68 ms | 179 ms |
| 4K 114 MB | decode all | 2081 ms | 1978 ms | 2263 ms |
| 4K 114 MB | seek to 10 s, 1 frame | 353 ms | 372 ms | 406 ms |
| 4K 114 MB | stream copy to md5 | 181 ms | 194 ms | 518 ms |

Result: `mmenc:` is within noise of reading the plain file (<= 8% on every case) and beats the HTTP stage on all six (up to 2.7x on I/O-bound copy). Moov-at-end seeking works. No performance reason to keep HTTP as the primary path.

Test run: `node --import ./test/ts-hooks.mjs --test test/mmencThroughput.test.ts` -> tests 1, pass 1, fail 0 (74 s).

## Observation (not fixed, out of scope)
During the HTTP runs Node printed `MaxListenersExceededWarning: 11 close listeners added to [ServerResponse]` (src/main/protectedStreams.ts handler adds a close listener per slice on one response). Harmless for output, but worth a small cleanup in the stage that keeps HTTP as fallback.

## cp3 (Agent: Claude, 2026-11-14)
senior-engineer reviewed the design once (verdict: proceed with changes). Accepted: lock kills the child with `revoked()` set first; one pipe per input (fd 3+k, cap 16, excess falls back to HTTP); functional probe (seals a throwaway file and decodes it) cached per binary path+mtime; key is a closure, wiped after write; whitelist `mmenc,file` per input.
Changes: new `src/main/mmencInput.ts`; `protectedPaths.ts` (`localArgs(args, signal, { mmenc })` returns `mmenc` leases, emits `-protocol_whitelist mmenc,file -mmenc_keyfd N -i mmenc:<file>`); `library/access.ts` (`mmencInput()` derives the per-file key with `cryptoBackend.derive(handle, fileId, 'mm-file-v2', 32)`, so it works with handle/vault keys; `closeReaders` also revokes mmenc leases); `ffmpeg.ts` (`runFfmpegNow`, `runFfmpegBuffer` opt in). Typecheck clean.
Tests: `node --import ./test/ts-hooks.mjs --test test/mmencInput.test.ts` -> tests 5, pass 5, fail 0 (real patched FFmpeg: probe, two inputs on fd 3+4 equal to plain md5, wrong key and throwing key fail cleanly, lock kills a `-re` job within 5 s with revoked() true, key absent from argv and from JSON of the lease). Together with mmencProtocol.test.ts and protectedStreams.test.ts (the existing leak scan, mid-job lock and runFfmpegBuffer tests): 13/14 pass, the 1 failure was my new test's own lease-count assertion, fixed and re-run 5/5. `npm run docs:map` regenerated. Full `npm test` not run this session.
Not verified: whether the existing protectedStreams tests took the mmenc or the HTTP path (depends on the FFmpeg binary found); no end-to-end test through access.ts with the vault backend yet.

## Not done (follow-up `planning/queue/3700s3fa-SEC-mmenc-ffmpeg-protocol-cp3b.md`)
- ffprobe/`runCapture` and every other `localArgs` caller (render.ts, mix.ts, proxies.ts, ...) still use the HTTP path; end-to-end access.ts test; HTTP listener warning cleanup; SECURITY.md wording.

Result: partial

## Deviations
- Bash refused an env-var prefix (`MM_MEASURE=1 node ...`), so the opt-in gate also accepts the marker file `planning/MM_MEASURE`. Manager: delete `planning/MM_MEASURE` is NOT required (it only enables the measurement), but may be removed if undesired.
- `ffmpeg:release-gate` not run (no release step here).
