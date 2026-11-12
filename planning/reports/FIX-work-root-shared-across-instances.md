# FIX-work-root-shared-across-instances
Agent: Claude
Result: done

## What / why
`cleanStaleWork()` removed every `render-*` / `sample-*` / `split-subs-*` folder under the shared temp work root at start-up, so starting a second instance (harness, other lane) deleted a running export's folder (ENOENT on `lane_0_0.txt`).

## Change (src/main/work.ts)
- `makeWorkDir` writes `.owner` (`{pid, at}`) into each run folder.
- `cleanStaleWork` for run folders: owner alive and not this process and folder < 24 h -> kept; owner dead -> removed at once (crash clean-up unchanged); own pid at start-up -> removed (stale reused id); no owner file (older versions) -> kept until 24 h, then removed (manager decision: data over delete). Text images (`text/`) of non-run folders are still removed.
- Harness-isolation alternative (work root under `MONTAGE_USER_DATA`) considered and NOT done: it would change `workRoot()` consumers (scan exclusions, staging) for a problem the owner marker solves; recorded as an option.
- Known limit: pid reuse by an unrelated process keeps a crashed folder until the 24 h age cutoff.

## Tests
- New `test/workRootShared.test.ts`: 3/3 pass (live owner kept, dead owner and own pid removed, unknown owner kept young / removed at 24 h, makeWorkDir writes owner).
- `npm run typecheck`: ok. Full `npm test`: tests 3764, pass 3761, fail 0, skipped 3. `npm run build`: ok.
- `docs/MAP.md` regenerated (`npm run docs:map`).
- No in-app check (not UI).

## Follow-ups
None.
