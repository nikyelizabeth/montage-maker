# FIX-QA-1.7.0-health-map
Agent: claude
Result: done

## What / why
QA-1.7.0 failed two gates. Fixed without touching any baseline:
1. `src/shared/live/obsImport.ts::parseObsSceneCollectionJson` (complexity 72) split into small helpers: `checkStructure`, `collectEntries`, `skipUnmappable`, `noteStrippedFields`, `mapSources`, `resolveSceneItems`, `mapScenes`, `addFallbackScene`, `validateAndRepair`. Behaviour identical (same issue codes/order/messages).
2. `docs/MAP.md` regenerated with `npm run docs:map`.

## Evidence (real output)
- `npm run typecheck`: clean (tsc --noEmit, no errors).
- `node --import ./test/ts-hooks.mjs --test test/live-obs-import.test.ts`: tests 9, pass 9, fail 0.
- `npm run health:check`: "11 cycles (baseline 11), 2 boundary violations (baseline 2), 52 high-complexity functions (baseline 56), duplication 0.88% (baseline 0.77%). Health check OK: no new serious regression". Baseline unchanged; `--update` not run.
- `npm run docs:map`: "Generated docs/MAP.md (2893 inventoried files)." `npm run docs:map:check`: "docs/MAP.md is current."

## Notes
Task named `test/*obsImport*.test.ts`; actual file is `test/live-obs-import.test.ts`. Full `npm test` not run (small refactor of one pure module; QA-1.7.0b re-runs the gate).

Follow-ups: QA-1.7.0b (1200z2) re-runs the gate.
