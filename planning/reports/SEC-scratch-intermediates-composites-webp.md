# SEC-scratch-intermediates-composites-webp
Agent: Claude
Result: partial (design and measurement done; implementation needs an FFmpeg patch/rebuild and files outside Owns; follow-up 3706ie)

## Design note (cp1)
Options for copy-joining protected scene composites without plaintext and without re-encoding:
- Concat filter: re-encodes (already measured, test/bgSealed.test.ts). Rejected.
- MPEG-TS pipe join (each composite remuxed `-c copy -output_ts_offset` to a pipe, stream-copied into a sealed output): measured in test/compositeTsJoin.spike.test.ts, h264 and hevc, ~80-110 ms for 3 tiny pieces, but one frame is lost per boundary (not frame-equal to the concat-demuxer copy join). TS cannot carry ProRes/JPEG 2000/VP9. Rejected.
- (b) one compose of all scenes: rejected by senior-engineer (breaks per-scene cache/resume, changes the render model).
- (a) patched `mmenc` protocol with an explicit shared per-run key mode so the concat demuxer can open `mmenc:` entries: the chosen route, blocked on an FFmpeg rebuild (manager) and edits to scripts/ffmpeg/patches/mmencproto.c.
senior-engineer (consulted once): proceed with (a) narrowed: a new opt-in option (e.g. `-mmenc_keyfd_shared`), never make `-mmenc_keyfd` sticky; one random key per join run, composites of that run sealed under it; key bound to an allowed path set, zeroed at close/exit; refuse unlisted `mmenc:` paths; concat list sealed or piped, `-safe 0`, `-protocol_whitelist concat,mmenc,file,pipe`; check fragmented mp4/mov/mkv probe by seeking; capability probe (`ffmpeg -h protocol=mmenc`) gates it; keep the restricted-folder fallback for unpatched builds. Tests required: unlisted path refused; frame-identical join for 6 codec/container pairs.

## Animated WebP (cp3)
Exception re-confirmed. Sealing needs a sharp decode from `protectedBuffer` (possible in animatedWebp.ts/protectedPaths.ts) plus a sealed writer that accepts raw frames on stdin; `runFfmpegSealedSeekable` uses `-nostdin`/stdin ignored and faststart is forbidden, and mmencOutput.ts/scratch.ts are outside this task's Owns.

## Changed
`docs/SECURITY.md` (exception text updated), `test/compositeTsJoin.spike.test.ts` (new measurement). No product code changed.

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test --test-force-exit test/compositeTsJoin.spike.test.ts`: tests 2, pass 2, fail 0.
Full `npm test` / `npm run build`: not run (no product code changed).

## Follow-up
`planning/queue/3706ie-SEC-scratch-intermediates-composites-mmenc-shared-key.md`
