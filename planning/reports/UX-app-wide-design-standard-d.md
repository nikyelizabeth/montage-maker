# UX-app-wide-design-standard-d

Agent: Claude
Result: partial (checkpoint 2 done; checkpoints 1 and 3 moved to queue/3435g9-UX-app-wide-design-standard-d2.md)

The earlier "waiting" report is superseded: dependency -c is done (c, c2 reports and log lines exist).

## Done
- Checkpoint 2, commit 07c05eb9: `npm run design:check` (scripts/design-check.mjs). Counts lines with raw colours (#hex, rgb/rgba/hsl/hsla) and raw font sizes in src/renderer/src (tokens.css excluded) and fails if any file exceeds scripts/design-check-allowlist.json (a ratchet; `-- --update` rewrites it; a line with `design-check-allow` is ignored). Baseline: 508 lines in 32 files.
- Test: test/designCheck.test.ts.

## Output
- `npm run design:check` -> `design:check: OK (508 allowlisted raw literal lines in 32 files, none above the allowlist)`
- `node --import ./test/ts-hooks.mjs --test test/designCheck.test.ts` -> tests 3, pass 3, fail 0
- `npm run typecheck` -> no errors

## Not done
- Checkpoint 1 (Documents, Inspector, panels/docking, onboarding, help viewer on shared components + screenshots) and checkpoint 3 (full npm test, build, harness, parity, parent done): no code or screenshots yet; full npm test/build not run in this session.

## Follow-up
planning/queue/3435g9-UX-app-wide-design-standard-d2.md
