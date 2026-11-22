# CF-conform report
Agent: Claude
Result: partial

## Done
- Audit: relink today = `relinkAssets` (src/main/library/service.ts) via `scan.relink` (same name + size). Assets carry `sha256`, `hashSource`, `reel`, `tcStart`. Slow-mo `src/shared/montage/conform.ts` untouched.
- `src/shared/ingest/conform.ts` (new, pure): `matchOffline`, `planConform`, `conformReport`. Order: content hash, reel + start TC, clip name (+ length). Ambiguous, missing, mismatch (hash conflict, frame rate, range beyond original, length, same reel other TC) are reported with reasons and never applied; profile boundary excludes other-profile originals.
- `test/ingest-conform.test.ts`: renamed file, duplicate names, reel/rate, partial range, hash conflict, missing original, profile boundary, plan + report.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/ingest-conform.test.ts`: tests 11, pass 11, fail 0.
- `npm run typecheck`: clean.

## Not done (follow-up CF-conform-b)
- Main-side candidate scan (hash/probe of a chosen folder) and apply as ONE undoable project transaction, protected projects staying encrypted.
- Media > Conform to originals dialog, `conform.*` commands (not added to exposed-commands.json), harness match, apply, mismatch report, Quick/Standard/Pro shots.
- Full npm test + build (not run; last A feature of stage not reached).

## Codex decisions
- New ingest module, slow-mo conform not overloaded. Name matching never wins over a known differing hash.
