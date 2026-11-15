# FIX-mmencOutput-test-skip-probe
Agent: Claude
Result: done

## What
`test/mmencOutput.test.ts`: the capability probe now requires both `mmenc_header` and `mmenc_keyfd` in `ffmpeg -h protocol=mmenc`, so a binary without the keyfd option makes the sealed-output tests skip instead of failing with `Option mmenc_keyfd not found.` Sealed-output assertions are unchanged.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/mmencOutput.test.ts`: 8 tests, pass 8, fail 0, skipped 0. The current vendored ffmpeg (rebuilt) supports `mmenc_keyfd`, so nothing skips now; the stricter probe only matters for older binaries.
- The 4 real-ffmpeg tests (renderPictureStream, segmentContainer, codecBackends, hdrOut; 31 tests): pass 31, fail 0. Real FFV1 round trip, PQ metadata x265, single pass vs picture stream + copy mux, real public-safe segment chain FFV1 all pass.
- `npm run typecheck`: clean.

## Not done / notes
Checkpoint "3 pass + 3 skip" was not observable: the current ffmpeg is capable, so all 3 pass. The skip path was not exercised against an older binary.
