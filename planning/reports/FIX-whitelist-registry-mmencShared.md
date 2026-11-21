# FIX-whitelist-registry-mmencShared

Agent: claude
Result: done

## What / why
R-release-1.6.23 stopped at `npm test`: `test/ffmpegProtocolWhitelist.test.ts` ("every direct FFmpeg spawn site has a recorded whitelist decision") failed because `src/main/mmencShared.ts` spawns FFmpeg but was not in the `SITES` map.

## Change
- `test/ffmpegProtocolWhitelist.test.ts`: `SITES` entry for `src/main/mmencShared.ts` (whitelisted: capability probe only, explicit `-protocol_whitelist mmenc,file`).
- No product change (`src/` untouched).

## Commits
- `a96fdbe5a` FIX-whitelist-registry-mmencShared: register mmencShared.ts whitelist decision in ffmpegProtocolWhitelist SITES (test-only, no product change) (Claude). This entry was already on `develop` when this task was picked up; this session verified it rather than re-applying it.
- Report/STATE/log commit: see CODEX-LOG.md line for this task.

## Tests (actual output)
- `node --import ./test/ts-hooks.mjs --test test/ffmpegProtocolWhitelist.test.ts`: tests 5, pass 5, fail 0. Includes `every direct FFmpeg spawn site has a recorded whitelist decision` (passed, 81.9 ms).
- `npm run typecheck` (`tsc --noEmit`): clean, no output.
- `npm test` (full suite, run once): `ℹ tests 6726`, `ℹ pass 6714`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 12`.

## In-app checks
Not applicable (test-only change).

## Follow-ups
None.

## Deviations
- Task's Done-when expects a fix commit; the registry line was already committed in `a96fdbe5a`, so no new product or test code was needed.
- Working tree had many unrelated modified planning/docs files before this session; only this task's files were staged and committed.
