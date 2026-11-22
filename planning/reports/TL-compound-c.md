# TL-compound-c — compound preview/export parity test

Agent: Claude
Result: done

## What
New `test/compoundParity.test.ts` (tests only; no render code changed). Preview (engine.ts, monitorPainter.ts) and export (render.ts `batchArrangement`) both build `effectiveArrangement(project, flattenCompounds(project))`; the test uses exactly that.
1. A grouped project resolves to the same clips (id, source, start, duration, in, filter, effects) and duration as the ungrouped project, with no `sequenceRef` reaching the renderer.
2. A compound nested inside a compound resolves the same.
3. Real FFmpeg (vendor/ffmpeg, skipped cleanly if missing): a frame (md5) taken at each resolved clip's source time matches the ungrouped clip's frame.

## Tests (actual output)
- `node --import ./test/ts-hooks.mjs --test test/compoundParity.test.ts`: tests 3, pass 3, fail 0, skipped 0.
- `test/compound.test.ts`: tests 7, pass 7, fail 0.
- `npm run typecheck`: clean.

## Mismatches
None found. Known limits of `flattenCompounds` (host effects, reverse/boomerang edge trims, batch>0) are not asserted.

## Note
The FFmpeg check uses a synthetic testsrc at the resolved source times, not the full filtergraph; the structural equality of the resolved clips is what guarantees identical render input.

Commit: see git log (`TL-compound-c`).
