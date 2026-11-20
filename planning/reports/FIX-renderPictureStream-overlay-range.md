# FIX-renderPictureStream-overlay-range
Agent: Claude
Result: done

## Cause (checkpoint 1)
Not the overlay, `-t`, `-r` or the logo input form. A range-only cut (`trim=start_frame=10:end_frame=64`) over the test's concatenated scenes also gave 33 frames. The two test scenes were made from different lavfi sources: `testsrc2` frames are untagged, `smptebars`/`rgbtestsrc` frames are tagged `tv/bt470bg` (ffprobe frame 44 vs 45). On FFmpeg 9.0.2 that colour-property change at the join re-initialises the filter graph, which restarts `trim`'s frame counter. `-reinit_filter 0` gives 54 frames, which confirms it. The overlay-only "3 frames differ" finding was not reproduced after the fix: the whole file is frame-identical on repeated runs.

## Fix (checkpoint 2)
Test-only: `test/renderPictureStream.test.ts` now tags both scene encodes with the same colour parameters (`setparams=range=tv:colorspace=bt709:...`), as the export's segments are (same encoder, same tags). No product change. No assertion was weakened; whole-case and overlay+range stay strict (frame count, decoded video, decoded audio, remux equality).

Product note (not a defect found): a mid-timeline colour-tag change between concatenated segments would restart trim counters on this build. Export segments are all encoded by the same code path with identical tags, so this does not occur there.

## Tests
`node --import ./test/ts-hooks.mjs --test test/renderPictureStream.test.ts`:
```
whole: 75 frames, video+audio identical; remux 101 ms
overlay+range: 54 frames, video+audio identical; remux 106 ms
✔ single pass vs picture stream + copy mux ... (4072 ms)
ℹ pass 1  ℹ fail 0
```
Full `npm test` was not re-run (test-only change in one file).

## Re-promotion check (2026-11-20, Agent: Claude)
Task was promoted again after completion. Fix `d6f2f9505` is on HEAD; re-ran the test, no code change: `✔ single pass vs picture stream + copy mux` (pass 1, fail 0; whole 75 frames, overlay+range 54 frames, video+audio identical).

## Manager: delete
planning/reports/scratch-overlay-range.test.ts (diagnostic scratch, agents cannot delete).
