# SEC-scratch-intermediates-rest

Agent: Claude
Result: partial (cp1 done; cp2/cp3 remainder = exceptions recorded in SECURITY.md, follow-up queued as 3706ib)

## What
- This task was a stale re-promotion: the cp2 export-intermediate work already shipped under 3706f/3706g/3706h (sealed segments, mixer, final audio mix, J2K intermediate, music mix; see SECURITY.md lines 255-260 and commits 61464d4a2, 0341b4a7e, 5e89992c4).
- cp1 (earlier session): alpha-motion VP9 WebM measured with the sealed `mmenc:` writer: sealed but no Duration/Cues, so it stays a documented exception (test `sealed alpha webm ... no duration` fails on purpose if FFmpeg changes).
- cp1 (this session, commit 9e6dbda2f): GIF muxer never seeks back, so `sealedContainer` now accepts `gif`: GIF conversions into a protected folder are written sealed through the pipe (no plain file in staging, reads back through the loopback stream). WAV and AVI still need a patched header and keep the staged fallback with the visible note. SECURITY.md updated.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/sealedWiring.test.ts test/sealedOutput.test.ts`: 20 pass, 0 fail.
- `node --import ./test/ts-hooks.mjs --test test/mmencOutput.test.ts`: 10 pass, 0 fail.
- `npm run typecheck`: clean. Full `npm test` not run (no last-commit-of-stage; follow-up is the stage end). No in-app check (convert path unit-tested with real FFmpeg).

## Not done (follow-up 3706ib)
- Plain files that remain in `privateJobDir`: scene composites (lossy copy-join cannot read `mmenc:`), background pieces/joins/stacks, AAC-in-MKV `audio.m4a`, whole-run fallback for >100 segments / non-mov/mp4 segment containers / piped stills / masked transitions; `estimate.ts` sample export; `extract.ts` kept-file staging.
- Animated WebP on scratch; removing `stagingTemp`/`outputStaging`/`privateJobDir` (alpha previews, WAV/AVI still need them).

## Codex decision
Safest: keep documented exceptions rather than add an untested concat-list reader or change a user's chosen format (WAV/AVI) to seal it.
