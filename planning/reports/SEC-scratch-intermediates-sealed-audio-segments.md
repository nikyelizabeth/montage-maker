# SEC-scratch-intermediates-sealed-audio-segments (Agent: Claude)

Result: done (stale re-promotion closed; no code changed)

## Findings
Both remaining checkpoints already shipped on develop:
- cp1 lossy final mix (AAC/MP3/Opus) sealed: 61464d4a2 (float-PCM NUT sealed, encoded inside every compose). Lossless part: 0341b4a7e. AAC in MKV stays a documented exception (+640 priming samples).
- cp2 segments/composites/lanes sealed: cf6af1013, 3682ca8ab, 53d1cdd51, fed15b4a4, 8f95a13d7, 55b10f4ce (in-app check 9/9). Remaining plain-file exceptions (scene composites, background pieces, whole-run fallbacks) are listed in docs/SECURITY.md.

## Tests (real output)
`node --import ./test/ts-hooks.mjs --test test/laneSealed.test.ts test/renderAudioSealed.test.ts test/renderAudioSealedLossy.test.ts test/jpeg2000Export.test.ts` -> tests 16, pass 16, fail 0. Parity lines: AAC mp4 equal, AAC mov equal, AAC mkv DIFFERENT (240640 vs 240000, the documented exception), Opus mkv/webm equal.

Not run: full npm test, build (no code changed).

## Follow-ups
None.
