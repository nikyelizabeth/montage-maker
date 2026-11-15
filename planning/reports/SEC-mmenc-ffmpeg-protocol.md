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

## Not done
- cp3: switch the input path to `mmenc:` (src/main/ffmpeg.ts, protectedPaths.ts) with HTTP as fallback; leak + lock tests green. It needs the vault's inherited key-handle delivery (spawn with an extra stdio pipe carrying the per-file key, revocation on lock) and a `senior-engineer` design review first (new IPC/handle surface). Left as the next action in STATE; task stays `Status: ready`.

## Deviations
- Bash refused an env-var prefix (`MM_MEASURE=1 node ...`), so the opt-in gate also accepts the marker file `planning/MM_MEASURE`. Manager: delete `planning/MM_MEASURE` is NOT required (it only enables the measurement), but may be removed if undesired.
- `ffmpeg:release-gate` not run (no release step here).
