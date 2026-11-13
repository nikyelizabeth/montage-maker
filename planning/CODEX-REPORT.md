# CODEX-REPORT: SEC-encrypted-output-pipe
Agent: Claude
Result: partial (cp1-cp3 proven on the new helper; wiring into the export/convert/split paths queued as 3600s3b2)

Journey status: no journey changed (the helper is not yet called by a product path).

- New `src/main/sealedOutput.ts` (`runFfmpegSealed`, `sealedContainer`): FFmpeg output goes to `pipe:1`, sealed with `ChunkedWriter` (MMENC2). Only `<dst>.part` (already encrypted) exists on disk; failure, cancel and lock remove it and leave no output.
- cp1 done: MKV, TS, fragmented MP4, FLAC decrypt and ffprobe reads them; marker scan of the output folder finds no plaintext.
- cp2 deviation (Codex decision): FFmpeg refuses `-movflags faststart` on a pipe (tested), so the "second `-c copy` pass writing through a pipe" cannot produce a classic MP4. A protected MP4/MOV is written fragmented with an empty moov FIRST (test checks moov precedes moof), never plain. A true classic MP4 needs the `mmenc:` protocol (3600s3h) or ephemeral-key scratch (3600s3c). Streamed WAV is refused (header has no length; audioRender writes WAV itself); FLAC streamed has no duration in its header but is readable.
- cp3 done: tests for failed FFmpeg, cancel mid-run, lock during run: no `.part`, no output.
- docs/SECURITY.md limit 4 notes the building block and its limits.
- Tests: `node --import ./test/ts-hooks.mjs --test test/sealedOutput.test.ts` 10 pass 0 fail; `npm run typecheck` ok. Full npm test not run (partial task, no product path changed).

Not done: calling `runFfmpegSealed` from render.ts (final encode `part`, copy path, parts), convert.ts and split.ts outputs for a protected Library destination (they still write a restricted plain staging file that deliverOutputs encrypts). Those paths run validate/chapters/rename on the file, so each needs a decrypt-for-check step. Follow-up: planning/queue/3600s3b2-SEC-encrypted-output-pipe-wiring.md.
Note: untracked `test/j2kProbe.scratch.test.ts` is not mine; left alone.
