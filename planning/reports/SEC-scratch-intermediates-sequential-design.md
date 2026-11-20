# SEC-scratch-intermediates-sequential-design

Agent: Claude
Result: partial (cp1 + cp2 done; cp3-4 queued as 3706g)

## cp1: fragmented MOV measurement
`test/segmentContainer.test.ts` now also writes FFV1 `.mov` segments with `-movflags frag_keyframe+empty_moov` (no seek back), joins them with concat copy (fragmented output) and overlays them (29.97 fps, 90000 timescale). Frame md5s equal the source frames and the overlay keeps every frame once. Output: `node --import ./test/ts-hooks.mjs --test test/segmentContainer.test.ts` -> tests 4, pass 4, fail 0. Decision: fragmented FFV1 MOV is a viable sealed container for segments/composites (cp3 of the follow-up still needs the concat-list reader).

## cp2: reader/writer helpers (src/main/scratch.ts)
- `scratchFfmpegWrite(run)`: FFmpeg writes a sealed MMENC2 scratch file under the session key (wraps `runFfmpegSealedSeekable`; refuses seek-back containers).
- `scratchFfmpegRead({files, args, bin})`: FFmpeg run with sealed scratch files as inputs; each gets `-protocol_whitelist mmenc,file -mmenc_keyfd 3+k -i mmenc:<file>`, keys via inherited pipes, lease released after the run.
- `destroyScratch` now calls `revokeMmencDomain` before zeroing the key, so running FFmpeg readers/writers die with the key.
- Test `test/scratchFfmpeg.test.ts`: real FFmpeg round trip (FFV1/NUT, 12 frames equal to source framemd5), file starts with `MMENC2`, no `.part` left, reads rejected after destroy. With `scratch.test.ts` and `mmencOutput.test.ts`: 13 tests, 13 pass, 0 fail. `npm run typecheck`: clean.

## Not done
- Senior-engineer consult and cp3 (j2k intermediate, per-track WAV on sealed scratch, render.ts changes, in-app export check, SECURITY.md) and cp4 (segments/composites): follow-up `planning/queue/3706g-SEC-scratch-intermediates-j2k-wav.md`. No production caller uses the helpers yet; SECURITY.md unchanged and still correct.

## Stale re-promotion closed (2026-11-20, Agent: Claude)
Re-promoted although cp3 and cp4 already shipped on develop: cp3 by 898e99e09 and SEC-scratch-intermediates-j2k-wav-cp2; cp4 by sealed-segments cp2/cp3/cp3b (53d1cdd51, 8f95a13d7, 55b10f4ce), with plain-file exceptions recorded in docs/SECURITY.md. No code changed. Result: done.

## Dirty paths on entry
Many tracked planning/ files (logs, shots) were already modified; none were committed by this task except planning/CODEX-TASK.md (STATE).
