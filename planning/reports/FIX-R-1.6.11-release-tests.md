# FIX-R-1.6.11-release-tests

Agent: claude-opus
Result: done

Journey status: no journey affected (test/harness fixes only; no product code changed).

## Root cause
`planning/` is in `.gitignore`. Lane B's harness-health work (3599w4: `// check:` tags on every
`planning/app/checks/*.mjs`, new `planning/app/checks/lib/check-stats.mjs`, `ensureCheckStats()` calls in
`lib/fresh.mjs` + `lib/profiles.mjs`) reached lane A's working tree through the shared planning folder but
was never committed (lane B integration excludes `planning/`). Develop therefore had `test/checkRegistry.test.ts`
and `scripts/qa-ui/run.mjs` (both committed) but not the tags or `check-stats.mjs`. The release runs in the
clean main checkout, so:
1. checkRegistry saw ~470 untagged check files;
3./4. `test/qaUiHarnessTimeout.test.ts` and `test/ui/qaUi.test.ts` crashed at import:
   `ERR_MODULE_NOT_FOUND ... planning\app\checks\lib\check-stats.mjs imported from scripts\qa-ui\run.mjs`
   (log lines 3728 and 4910).
2. MTC test: fixed sleeps (60 ms / 40 ms) against a 5 ms pump timer; under the loaded release run no full
   frame had been queued yet after 60 ms (`0 !== 1`). Timing-only, code is correct.

## Fixes (commits)
- c68d32ea5 fix1: commit the tag lines (all diffs verified tag-only, 1 line each; lib/fresh + lib/profiles 2 lines)
  and `git add -f planning/app/checks/lib/check-stats.mjs`. Fixes failures 1, 3 and 4.
- fix2 commit (subject "FIX-R-1.6.11 fix2"): `test/timecodeSyncSettings.test.ts` MTC test polls (`until`, 5 s cap)
  for the full frame and for the lock's cancel (`cancel:true` with 0 packets; the full frame itself is also sent
  with `cancel:true`, so the wait keys on the empty packet list), then keeps the exact assertions
  (exactly one 10-byte full frame; nothing more after lock). Not skipped, not weakened.
- Checked: the only `planning/` imports from scripts/test are `lib/check-stats.mjs`, `lib/avsync.mjs`,
  `lib/fresh.mjs`; all are tracked now (`git ls-files planning/app/checks/lib`).

## Tests (real output)
- checkRegistry: 2/2 pass.
- MTC test: 20/20 runs pass (10 single-test runs concurrently + 5 single + 5 whole-file runs, file 10/10 each).
- qaUiHarnessTimeout + ui/qaUi: 15/15 pass.
- `npm run typecheck`: clean.
- Full `npm test` run 1: tests 4935, pass 4928, fail 0, cancelled 0, skipped 7 (185 s).
- Full `npm test` run 2: tests 4935, pass 4928, fail 0, cancelled 0, skipped 7 (265 s).

## Not done / follow-ups
- Not run: a test pass in a fresh clean checkout (would need a second node_modules); the release re-run is that check.
- Risk for the manager: lane B work under `planning/` that tests/scripts import is not carried by integration.
  Suggest the runner's lane B integration (or the lane B task) force-adds tracked-needed files under
  `planning/app/checks/` (out of this task's Owns: run-agents.ps1 is not editable by agents).
- Other timing-based waits in test/timecodeSyncSettings.test.ts did not fail; left unchanged (bounded scope).

Manager: re-queue R-1.6.11.
