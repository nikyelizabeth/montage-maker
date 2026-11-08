# MT-F2-qa-gate-health-wiring

Agent: Claude (Haiku 5.5)
Result: partial
Status set: blocked (health ratchet fails on develop; decision needed)

## What
- Dependency met: `scripts/health` has commit `934165b` on develop (MT-2/MT-4).
- Wired into `planning/queue/3426-QA-1.6.7.md` (new section "Health ratchet and flaky register"):
  - `npm run health:check` must pass; no `--update` to make it pass without review and a logged decision.
  - Failing-then-passing tests on rerun get a `docs/FLAKY.md` row in the same pass; never-quarantine tests keep blocking.
- Not changed: `planning/CURRENT-RULES.md` QA section (manager-owned, per task text).
- No tracked file changed: `planning/queue/` is not tracked by git (`git ls-files` empty), so there is no commit for this task. `docs/MAP.md` unchanged.

## Checks (actual output)

`npm run docs:map:check`:
```
docs/MAP.md is current.
```

`npm run health:check` (exit 1):
```
Health check vs baseline: 7 cycles (baseline 7), 2 boundary violations (baseline 2), 59 high-complexity functions (baseline 59), duplication 0.33% (baseline 0.34%).
FAIL Complexity grew in already-high function: src/renderer/src/App.tsx::App#1 177 -> 183
FAIL Complexity grew in already-high function: src/shared/music/model.ts::run#1 159 -> 166
FAIL Complexity grew in already-high function: src/shared/audioProtocol.ts::validateEngineRequest#1 149 -> 151
FAIL Complexity grew in already-high function: src/shared/audioGraph.ts::validateGraphDescription#1 59 -> 77
FAIL Complexity grew in already-high function: src/shared/music/model.ts::validateSection#1 64 -> 71
FAIL Complexity grew in already-high function: src/shared/audioProtocol.ts::validateOfflineSpec#1 54 -> 56
FAIL Complexity grew in already-high function: src/shared/music/model.ts::validateMixRefs#1 41 -> 44
Health check FAILED: 7 new serious regression(s). If intentional, review and run: node scripts/health/check.mjs --update
```

## Why this is partial
The gate is wired, but the current develop head already fails it: seven complexity regressions against the baseline, four of them in `src/shared/` validation/model code and in `App.tsx`. I did not run `--update`: that would move the baseline without review, which weakens the gate. The regressions were not investigated here (source is outside `Owns:`).

## Decision needed (owner or manager)
Choose one before QA-1.6.7:
1. A follow-up task that reduces these seven functions' complexity back to baseline (preferred), or
2. A reviewed baseline update with the reason logged here.

## Follow-ups
- Follow-up for the seven regressions (see above); QA-1.6.7 cannot pass the health gate until one of the two options is taken.

Deviations: none from the task text beyond the result above.
