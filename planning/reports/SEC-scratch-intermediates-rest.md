# SEC-scratch-intermediates-rest

Agent: Claude
Result: partial (cp1 done as measured exception; cp2-cp3 in queue/3706e)

## What
- cp1: tried the sealed `mmenc:` writer for alpha-motion previews (VP9+alpha WebM). Measured with `runFfmpegSealedSeekable` plus ffprobe on the decrypted result: the file is sealed and VP9 but `format.duration` is absent (sequential/live Matroska has no Duration or Cues), the same defect as the pipe route. Alpha previews therefore stay a documented exception; no silent plain fallback was added (proxies.ts unchanged).
- Seek-back user outputs (AVI, GIF, WAV, classic MP4/MOV) are refused by `sequentialMuxerArgs`; changing a user's chosen format to seal it is a product decision, so they stay on `outputStaging` and are documented.
- Added test `sealed alpha webm is sealed and VP9 but has no duration` (fails on purpose if a future FFmpeg writes a duration sequentially). Updated docs/SECURITY.md (item 2 exception text).

## Tests
`node --import ./test/ts-hooks.mjs --test test/mmencOutput.test.ts`: tests 8, pass 8, fail 0, skipped 0.
No typecheck needed (test + docs only). No in-app check (no app change).

## Follow-up
planning/queue/3706e-SEC-scratch-intermediates-sequential-formats.md (cp2 export intermediates on sealed scratch with NUT/MKV/TS, cp3 WebP and cleanup).

## Codex decision
Safest option: keep plaintext-staging exceptions documented over changing users' output formats or shipping alpha previews with no duration.
