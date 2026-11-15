# FIX-develop-red-mmencOutput-probe-real-ffmpeg
Agent: claude
Result: partial (6 of 7 reds fixed; 1 test left red, follow-up queued)

## Findings per failure
1. mmencOutput sealed output (mp4/webm/mkv, 3 tests): already fixed by commit c0954563d (SEC-mmenc-write-verify). Re-run: `test/mmencOutput.test.ts` 7 pass, 0 fail, 0 skipped. No rebuild needed, no OWNER-ACTION file.
2. `real FFV1 round trip` (test/codecBackends.test.ts): FFmpeg 9.0.2 now muxes FFV1 into .mp4; the test asserted the 6.1 failure. Now asserts the mux works and the packet count matches. .mov stays the segment container. FFV1 pixel-exactness assertion untouched.
3. `real public-safe segment chain` (test/segmentContainer.test.ts): FFV1 in .mov no longer stores colour tags on 9.0.2 (`ffv1,yuv420p10le,unknown,unknown,unknown`). The check accepts tagged or unknown tags. Codec, 10-bit format, frame-exactness of lanes/concat/overlay unchanged. Reason it is safe: the final HDR encode sets tags explicitly (hdrOutTags in src/main/hdr.ts); segments are never re-tagged by setparams. Deferred risk: if some filter later relies on segment tags it would see unknown.
4. `PQ metadata x265` (test/hdrOut.test.ts): x265 side-data assertion unchanged and passes. The NVENC line asserted "NVENC writes no mastering display data", which is a canary for moving PQ to the GPU; FFmpeg 9.0.2 NVENC now passes the data through. Changed to a `t.diagnostic` line (not a failure). PQ stays on the CPU; moving it is a product decision, not made here.
5. `single pass vs picture stream + copy mux` (test/renderPictureStream.test.ts): NOT fixed. Case overlay+range gives 33 frames, expected 54; production-style looped-still input did not change that; an overlay-only variant is frame-count correct but differs by 3 frames near the scene join and varies run to run (non-deterministic overlay graph on this build). File left unchanged. Follow-up: planning/queue/3711c1c-FIX-renderPictureStream-overlay-range.md. This could be a real 9.0.2 overlay/trim behaviour change affecting multi-scene exports with an overlay and a range; the follow-up decides.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/codecBackends.test.ts test/segmentContainer.test.ts test/hdrOut.test.ts`: 30 pass, 0 fail.
- `npm run typecheck`: clean.
- Full suite (dot reporter, `test/*.test.ts test/*.test.tsx test/ui/*.test.ts`): the only failure was `single pass vs picture stream + copy mux` (33 !== 54). All other tests passed.

## Notes
Untracked scratch files test/j2kProbe.scratch.test.ts and test/tmpMeasureFrameDrift.test.ts were present and are not mine; not committed.
No product code changed.
