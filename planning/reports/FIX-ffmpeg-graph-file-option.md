# FIX-ffmpeg-graph-file-option
Agent: claude
Result: done

## What / why
The self-built FFmpeg rejects `-filter_complex_script`; FFmpeg 7+ reads a graph file with `-/filter_complex <file>`. Every export whose filter graph exceeded MAX_COMMAND (24 000 chars) failed. Replaced the option name at the three long-graph fallback sites (nothing else changed):
- src/main/ffmpeg.ts:61
- src/main/sealedOutput.ts:114
- src/main/scratch.ts:270

## Tests (real output)
- New test/ffmpegGraphFile.test.ts: real vendor FFmpeg via runFfmpeg with a >24 000-char graph (5 500 chained `null` filters): `✔ ... (1215ms)`, pass 1 fail 0.
  (First attempt padded with an `eq` expression and failed on FFmpeg's own expression limits, not the option; the graph file was read correctly. Switched to a `null` chain.)
- `npm run typecheck`: clean.
- Full `npm test`: tests 6083, pass 6073, fail 0, skipped 10 (sealed-output and scratch tests included).

## Follow-ups
None. Not run: in-app harness (not UI).
