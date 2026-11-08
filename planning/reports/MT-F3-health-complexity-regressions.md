# MT-F3-health-complexity-regressions
Agent: Claude
Result: done
Commit: d326953 1.6.7 health: resolve complexity regressions (Claude)

## What / why
`npm run health:check` failed with 7 complexity regressions (App.tsx::App, music/model.ts run/validateSection/validateMixRefs, audioProtocol.ts validateEngineRequest/validateOfflineSpec, audioGraph.ts validateGraphDescription). All are validators or a top-level composition component. Option (b) was chosen: accept into the baseline with a one-line justification each (docs/DEBT.md D-007). No source change, so no behaviour risk. Splitting security-boundary validators was rejected as unnecessary risk.

Baseline updated via `npm run health:check -- --update`.

## Evidence
- Before: `Health check FAILED: 7 new serious regression(s)`.
- After: `Health check OK: no new serious regression` (59 high-complexity functions, baseline 59).
- `npm run typecheck`: clean.
- `npm test`: tests 2386, pass 2385, fail 0, skipped 1.
- `npm run build`: not run (no source changed). Native files unchanged.

## Follow-ups
Revisit extraction of these validators at 1.6.13 (D-007).
