# QA-1.7.2c (1.7.2 QA gate re-run after FIX-QA-1.7.2-ui)

Agent: claude
Result: done

## Results (all run in this session)
| Check | Result |
|---|---|
| `npm run typecheck` | clean (tsc --noEmit, no output) |
| `npm test` | tests 6889, pass 6877, fail 0, cancelled 0, skipped 12 |
| `npm run build` | OK (electron-vite; main, preload, renderer built; only the known INEFFECTIVE_DYNAMIC_IMPORT warnings) |
| `npm run health:check` | OK: 11 cycles (baseline 11), 2 boundary violations (baseline 2), 52 high-complexity functions (baseline 56), duplication 0.88% (baseline 0.77%); no new serious regression |
| `npm run docs:map:check` | was STALE at first run ("docs/MAP.md is stale"); regenerated with `npm run docs:map` (only the Inventory SHA-256 line changed, because src/test files changed in the FIX commit); re-check: "docs/MAP.md is current." MAP committed with this report |
| `npm run audit:release` | OK: no high/critical production advisories (1 low, katex, already recorded, deferred to 5225) |
| `npm run bench:budgets` | 25 metrics, 5 unmeasured, 0 warning, 0 failing |
| `npm run journeys` | D18 45/45, J1 stage 4 22/22, Music Video reference production 58/58 checks passed; J1 Musician 5 passing / 5 possible / 8 total |
| `npm run qa:ui` (pr matrix, background + wait-qa-ui.mjs) | PASS: checks 731, pass 726, fail 0, untested 5, blocking 0 (report planning/reports/qa-ui-1.7.1.md) |

Compared with QA-1.7.2b: qa:ui went from FAIL (1 high raw colours, 33 medium visual) to PASS with 0 failures; everything else unchanged.

## Findings
- No critical or high open.
- Low/process: the MAP digest was stale after the FIX-QA-1.7.2-ui commit (that fix did not regenerate it). Fixed here.
- Untracked files in the tree (docs/journeys/results/*, docs/FLAKY.md.add, modified docs/HEALTH.md) were left uncommitted: not mine, not part of this task.
- No test failed then passed, so docs/FLAKY.md is unchanged.

## Follow-ups
None required. PREP-1.7.2 (queue 1400z3) may proceed (Depends: QA-1.7.2c).

## Deviations
Regenerated docs/MAP.md although Owns lists only the report: mandated by the repo rule to regenerate the map after source changes; one-line digest change.
